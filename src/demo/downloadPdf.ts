/**
 * PROTOTYPE ONLY – remove before release
 *
 * Makes a one-page placeholder PDF in the browser so "Download" buttons work
 * without a server (onboarding documents, boot camp slides, pitch deck preview).
 * Production: real files come from private storage through short-lived signed
 * links (System Design §8), and this file is deleted.
 */

/** Keeps only plain ASCII and escapes the characters that have a meaning inside a PDF. */
function escapePdfText(value: string): string {
  return value.replace(/[^\x20-\x7E]/g, "-").replace(/[\\()]/g, "\\$&");
}

/** Builds the bytes of a tiny valid one-page PDF with a title and one line of text. */
export function buildDemoPdf(title: string, line: string): Blob {
  const text = `BT /F1 20 Tf 72 720 Td (${escapePdfText(title)}) Tj 0 -30 Td /F1 11 Tf (${escapePdfText(line)}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefPosition = pdf.length; // all text is ASCII, so string length = byte position
  pdf +=
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPosition}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

/** Saves a placeholder PDF, e.g. downloadDemoPdf("Program Agreement") saves "program-agreement.pdf". Browser only. */
export function downloadDemoPdf(title: string, line = "Demo document - AECO Collective prototype."): void {
  const link = document.createElement("a");
  const url = URL.createObjectURL(buildDemoPdf(title, line));
  link.href = url;
  link.download = `${title.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase()}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
