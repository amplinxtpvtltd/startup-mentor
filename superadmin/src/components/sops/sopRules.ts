/**
 * SOP form rules (Superadmin PRD §6.8; prototype `sops.html`), shared by the browser form
 * and the server action.
 *
 * Plain functions with no React and no server code, so both sides import the SAME rule.
 * The browser check is only fast feedback; `src/app/(panel)/sops/actions.ts` runs every
 * check again on the server (and the database function checks once more).
 */
import { DAY, formatDate } from "@/lib/datetime";

/** Shortest title, and longest title and version (same `maxLength` as the prototype). */
export const SOP_TITLE_MIN = 3;
export const SOP_TITLE_MAX = 100;
export const SOP_VERSION_MAX = 12;
/** PDF only, under 10 MB (System Design §8). */
export const SOP_FILE_MAX_BYTES = 10 * 1024 * 1024;

/** Field errors of the Upload / Update form (key = field name). */
export type SopFieldErrors = Partial<Record<"title" | "version" | "file", string>>;

/** Title and version checks. `currentVersion` is set when updating (the new version must differ). */
export function checkSopFields(title: string, version: string, currentVersion?: string): SopFieldErrors {
  const errors: SopFieldErrors = {};
  const t = title.trim();
  const v = version.trim();
  if (!t) errors.title = "Enter a title.";
  else if (t.length < SOP_TITLE_MIN) errors.title = `Use at least ${SOP_TITLE_MIN} characters.`;
  else if (t.length > SOP_TITLE_MAX) errors.title = `Use at most ${SOP_TITLE_MAX} characters.`;
  if (!v) errors.version = "Enter a version, for example v1.";
  else if (v.length > SOP_VERSION_MAX) errors.version = `Use at most ${SOP_VERSION_MAX} characters.`;
  else if (currentVersion !== undefined && v.toLowerCase() === currentVersion.toLowerCase()) {
    errors.version = "Use a new version. This one is already live.";
  }
  return errors;
}

/** File check: a PDF (name and type) under 10 MB. Returns the error text or null. */
export function checkSopFile(file: { name: string; type: string; size: number }): string | null {
  if (!/\.pdf$/i.test(file.name) || (file.type !== "" && file.type !== "application/pdf")) return "Choose a PDF file.";
  if (file.size > SOP_FILE_MAX_BYTES) return "The file must be under 10 MB.";
  if (file.size === 0) return "This file is empty. Choose another PDF.";
  return null;
}

/** Next version for "Update": v2 → v3 (falls back to v2 when the version has no number), like the prototype. */
export function nextVersion(version: string): string {
  const match = /^v?(\d+)$/i.exec(version.trim());
  return match ? `v${Number(match[1]) + 1}` : "v2";
}

/** "today", "1 day ago", "3 days ago" (prototype wording for the Updated column). */
export function updatedAgo(at: number, now: number): string {
  const days = Math.floor((now - at) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days > 60) return formatDate(at);
  return `${days} days ago`;
}

