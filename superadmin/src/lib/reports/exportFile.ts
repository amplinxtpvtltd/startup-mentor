/**
 * Builds the exported report file (CSV or Excel) on the server. No package is needed: an .xlsx file is a
 * ZIP with a few small XML files, and one sheet of names and numbers needs only the parts below.
 *
 * Formula injection: a name that starts with = + - @ could run as a formula when the file is opened.
 *  - CSV: such a text gets a leading ' (the usual guard).
 *  - Excel: texts are stored as text cells, marked "quotePrefix" (Excel's own "this is text" mark), so
 *    they stay text even when someone edits the cell.
 */
import { deflateRawSync } from "node:zlib";

type Cell = string | number;

/** Text that a spreadsheet could read as a formula (also after spaces, a tab or a line break). */
const looksLikeFormula = (text: string): boolean => /^\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/.test(text);

/** One CSV cell: numbers as they are, text guarded, and quoted when it holds a comma, quote or line break. */
function csvCell(cell: Cell): string {
  if (typeof cell === "number") return String(cell);
  const text = looksLikeFormula(cell) ? `'${cell}` : cell;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV with a byte-order mark, so Excel reads names with accents or Indian scripts correctly. */
export function buildCsv(rows: Cell[][]): Buffer {
  return Buffer.from(`\uFEFF${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`, "utf8");
}

/** Makes text safe inside XML; control characters are not allowed in XML at all, so they are dropped. */
const xml = (text: string): string =>
  text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** 0 → "A", 25 → "Z". Reports have a handful of columns. */
const column = (index: number): string => String.fromCharCode(65 + index);

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";

/** A real .xlsx with one sheet. The first row is bold. */
export function buildXlsx(sheetName: string, rows: Cell[][]): Buffer {
  const cells = rows.map((row, r) => `<row r="${r + 1}">${row.map((cell, c) => {
    const at = `r="${column(c)}${r + 1}"`;
    return typeof cell === "number"
      ? `<c ${at}><v>${cell}</v></c>`
      : `<c ${at} s="${r === 0 ? 2 : 1}" t="inlineStr"><is><t xml:space="preserve">${xml(cell)}</t></is></c>`; // s = style below
  }).join("")}</row>`).join("");

  return zip({
    "[Content_Types].xml": `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/></Types>`,
    "_rels/.rels": `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${xml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    // Styles: 0 = number, 1 = text (quotePrefix), 2 = bold text for the header row.
    "xl/styles.xml": `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" quotePrefix="1"/><xf xfId="0" fontId="1" applyFont="1" quotePrefix="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `${HEAD}<worksheet xmlns="${MAIN}"><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="${Math.max(rows[0]?.length ?? 2, 2)}" width="16" customWidth="1"/></cols><sheetData>${cells}</sheetData></worksheet>`,
  });
}

/** Checksum every ZIP entry must carry (CRC-32). */
function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** A small ZIP writer: for each file a header + compressed data, then the list of files at the end. */
function zip(files: Record<string, string>): Buffer {
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let offset = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = Buffer.from(path, "utf8");
    const raw = Buffer.from(text, "utf8");
    const packed = deflateRawSync(raw);
    // Shared fields: version 2.0, UTF-8 names, method 8 (deflate), date 1 Jan 1980, checksum, sizes, name length.
    const info = Buffer.alloc(26);
    [20, 0x0800, 8, 0, 0x21].forEach((v, i) => info.writeUInt16LE(v, i * 2));
    [crc32(raw), packed.length, raw.length].forEach((v, i) => info.writeUInt32LE(v, 10 + i * 4));
    info.writeUInt16LE(name.length, 22);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), info, name, packed);
    // The list entry repeats the fields and says where the file starts.
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    list.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), info, tail, name);
    offset += 4 + info.length + name.length + packed.length;
  }
  const directory = Buffer.concat(list);
  const count = Object.keys(files).length;
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}
