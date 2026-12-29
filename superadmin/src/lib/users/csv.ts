/**
 * Builds the Users export file (CSV) on the server.
 *
 * Why here and not in the browser: the rows come from the server's own data (the
 * browser only says which ids were ticked), and the export is audit-logged by the
 * backend (PRD §9).
 *
 * Spreadsheet safety: a cell that starts with = + - @ (or a tab / carriage return) could be
 * run as a formula when the file is opened in Excel ("CSV injection"), so it gets a
 * leading apostrophe. Every cell is quoted and inner quotes are doubled.
 */
import type { UserExportRow } from "./data";
import { USER_ROLE } from "./model";
import { USER_STATUS } from "@/lib/status";

/** Makes one cell safe: formula guard, then CSV quoting. */
function cell(value: string | null): string {
  let text = value ?? "";
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** The whole file: header line + one line per user, Windows line ends (opens cleanly in Excel). */
export function usersToCsv(rows: readonly UserExportRow[]): string {
  const header = ["Name", "Role", "Organisation", "Email", "Cohort", "Status"].map(cell).join(",");
  const lines = rows.map((row) =>
    [row.fullName, USER_ROLE[row.role].label, row.organisation, row.email, row.cohortName, USER_STATUS[row.status].label].map(cell).join(","),
  );
  return [header, ...lines].join("\r\n");
}
