// PDF attachments on posts (class notes, a lease, a flyer…).
// Stored privately in the "post-files" bucket, like photos; see docs/post-files.md.
export const FILE_BUCKET = "post-files";
export const MAX_FILES = 3;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const FILE_SIZE_ERROR = "Each PDF must be 10MB or smaller.";

// What a post stores for each PDF: where it is, the name to show, and its size.
export type PostFile = { path: string; name: string; size: number };

// "Lecture 3 (final).pdf" stays readable; control characters and slashes go, and it ends in .pdf.
export function cleanFileName(name: string) {
  const printable = Array.from(name, (char) => (char < " " || char === "\u007f" || char === "/" || char === "\\" ? " " : char)).join("");
  const base = printable.replace(/\s+/g, " ").trim().replace(/\.pdf$/i, "");
  return `${(base || "Attachment").slice(0, 100)}.pdf`;
}

// "820 KB", "2.4 MB"
export function fileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Checks the file is really a PDF (it starts with "%PDF-") and small enough.
export async function checkPdf(file: File): Promise<void> {
  const named = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!named) throw new Error("Only PDF files can be attached.");
  if (file.size === 0) throw new Error("This PDF is empty.");
  if (file.size > MAX_FILE_BYTES) throw new Error(FILE_SIZE_ERROR);
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (String.fromCharCode(...head) !== "%PDF-") throw new Error("This file isn't a readable PDF.");
}
