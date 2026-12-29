"use server";

/**
 * Reports export action (SA-19 Reports tab; PRD §6.9, §9; System Design §7 "Export CSV / Excel").
 *
 *  1. Role first: only roles that may EDIT Reports may export (Super Admin). A Viewer has
 *     read-only Reports; Viewer export is PRD open question 4, so it is DENIED until confirmed.
 *  2. Every filter is checked again against the server's own lists (report, cohort, status,
 *     domain, range) and the format against csv / xlsx.
 *  3. `exportReport` builds the file from the database (never from browser data), guards
 *     cells against formula injection; the database function writes the audit row and refuses other roles.
 *  4. The audit log page is refreshed so the export shows there at once.
 */
import { revalidatePath } from "next/cache";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { safeAction, type ActionResult } from "@/lib/backend";
import { exportReport, getReportFilterOptions, type ExportFile, type ExportFormat } from "@/lib/reports/reports";
import { adminRoutes } from "@/lib/routes";
import { parseReportFilters } from "@/components/reports/reportRules";

/** Turns an unknown browser value into a plain string (anything else counts as empty). */
const str = (value: unknown): string => (typeof value === "string" ? value : "");

export async function exportReportAction(rawFilters: Record<string, unknown>, rawFormat: unknown): Promise<ActionResult<ExportFile>> {
  const session = await requireSection("reports");
  if (!canEdit(session.role, "reports")) return { ok: false, message: "You do not have permission to export reports." };

  const format: ExportFormat | null = rawFormat === "csv" || rawFormat === "xlsx" ? rawFormat : null;
  if (!format) return { ok: false, message: "Choose CSV or Excel." };

  // Cohort and domain must be values the server itself lists.
  const options = await safeAction("getReportFilterOptions", () => getReportFilterOptions());
  if (!options.ok) return options;
  const input = rawFilters && typeof rawFilters === "object" ? rawFilters : {};
  const filters = parseReportFilters(
    {
      report: str(input.report),
      cohort: str(input.cohort),
      status: str(input.status),
      domain: str(input.domain),
      range: str(input.range),
    },
    options.data,
  );

  const result = await safeAction("exportReport", () => exportReport(filters, format));
  if (result.ok) revalidatePath(adminRoutes.reports());
  return result;
}
