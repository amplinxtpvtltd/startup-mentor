/**
 * Checks the PDFs of an "Upload document templates" window (Applications → Onboarding, Mentors → Approve).
 * Server-only. The Storage bucket checks type and size again. No virus scanner is connected yet.
 */
import { TEMPLATE_MAX_BYTES } from "@/lib/applications/rules";

export interface TemplateFile<K extends string> {
  kind: K;
  name: string;
  bytes: Uint8Array;
}

/** True when the file really starts like a PDF ("%PDF-"), whatever its name says. */
function looksLikePdf(bytes: Uint8Array): boolean {
  const magic = [0x25, 0x50, 0x44, 0x46, 0x2d];
  return magic.every((b, i) => bytes[i] === b);
}

/** Reads the picked files (at most one per kind), or says what is wrong with them. */
export async function readTemplateFiles<K extends string>(formData: FormData, kinds: readonly K[]): Promise<{ files: TemplateFile<K>[] } | { message: string }> {
  const files: TemplateFile<K>[] = [];
  for (const kind of kinds) {
    const entries = formData.getAll(kind);
    const file = entries[0];
    if (file === undefined) continue;
    if (entries.length > 1 || !(file instanceof File) || file.size === 0) return { message: "Something in the form is not valid. Refresh the page and try again." };
    if (file.size > TEMPLATE_MAX_BYTES) return { message: "Choose a PDF of 10 MB or less." };
    // Some browsers send no type; the content check below is the real test.
    const typeOk = file.type === "" || file.type === "application/pdf";
    if (!/\.pdf$/i.test(file.name) || !typeOk || file.name.length > 200) return { message: "Choose a PDF file." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!looksLikePdf(bytes)) return { message: "Choose a PDF file." };
    files.push({ kind, name: file.name, bytes });
  }
  return files.length ? { files } : { message: "Choose a new file to replace a template." };
}

/** The name people save the file under: kept within the column limit (120), with its ending. */
export const templateFileName = (name: string): string => (name.length <= 120 ? name : `${name.slice(0, 116)}.pdf`);
