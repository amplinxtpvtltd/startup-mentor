/**
 * Reports (SA-19 Reports tab, Superadmin PRD §6.9; prototype `reports-settings.html`, Screen 26)
 * — API seam. Server-only.
 *
 * Filters: Cohort · Status (cohort status) · Domain · Date range; reports: "Applications by
 * cohort", "Mentoring sessions", "Mentor capacity". Export as CSV or Excel.
 *
 * Data: `admin_report_options`, `admin_report` (Super Admin and Viewer) and `admin_export_report` (Super Admin
 * only; Viewer export is PRD open question 4, denied until confirmed). Every number is counted in the
 * database; the rules of each report are written above `report_rows` in the migration. Rows hold names and
 * counts only, never contact details. An export reads the rows again (never from the browser), writes the
 * audit row in the same call, and the file is built here.
 */
import { currentTime, IST_OFFSET } from "@/lib/datetime";
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { buildCsv, buildXlsx } from "./exportFile";

/** The three reports in the picker. */
export type ReportName = "applications" | "sessions" | "capacity";

/** Cohort status filter (prototype: Active / Completed). */
export type CohortPhase = "active" | "completed";

/** Date range filter. "all" = all time (the prototype's default). */
export type ReportRange = "30d" | "90d" | "all";

/** File formats offered by the export buttons. */
export type ExportFormat = "csv" | "xlsx";

/** Filters as they travel from the address to the server (already checked). */
export interface ReportFilters {
  report: ReportName;
  /** Cohort id, or "all". */
  cohort: string;
  status: CohortPhase | "all";
  /** Innovation domain key as listed by `getReportFilterOptions`, or "all". */
  domain: string;
  range: ReportRange;
}

/** Choices for the Cohort and Domain drop-downs. */
export interface ReportFilterOptions {
  cohorts: { id: string; name: string }[];
  domains: { id: string; name: string }[];
}

/** One report, ready to draw: column titles and rows of cells (first cell = row name). */
export interface ReportTable {
  columns: { label: string; numeric: boolean }[];
  rows: { id: string; cells: (string | number)[] }[];
}

/** The exported file, built on the server. */
export interface ExportFile {
  fileName: string;
  mimeType: string;
  /** File content, base64. */
  base64: string;
}

/** Name and columns of each report. The database returns the cells in this order. */
const REPORTS: Record<ReportName, { title: string; columns: ReportTable["columns"] }> = {
  applications: { title: "Applications by cohort", columns: [{ label: "Cohort", numeric: false }, { label: "Applications", numeric: true }] },
  sessions: {
    title: "Mentoring sessions",
    columns: [{ label: "Mentor", numeric: false }, { label: "Sessions", numeric: true }, { label: "Completed", numeric: true }, { label: "Cancelled", numeric: true }],
  },
  capacity: {
    title: "Mentor capacity",
    columns: [{ label: "Mentor", numeric: false }, { label: "Active startups", numeric: true }, { label: "Maximum", numeric: true }, { label: "Free places", numeric: true }],
  },
};

/** What people read for an innovation domain key (same list as the startup registration, step 3). */
const DOMAIN_LABEL: Record<string, string> = {
  "laser-scanning": "3D Laser Scanning",
  "generative-design": "Generative Design",
  "ai-site-inspection": "AI Site Inspection",
  "carbon-accounting": "Carbon Accounting",
  "autonomous-machinery": "Autonomous Machinery",
  "modular-prefab": "Modular Prefabrication",
  "iot-sensors": "IoT Sensors",
  "safety-telematics": "Safety Telematics",
};

/** Filters as the database functions take them (null = all). */
const toParams = (f: ReportFilters) => ({
  p_report: f.report,
  p_cohort: f.cohort === "all" ? null : f.cohort,
  p_phase: f.status === "all" ? null : f.status,
  p_domain: f.domain === "all" ? null : f.domain,
  p_days: { "30d": 30, "90d": 90, all: null }[f.range],
});

/** Cohort and domain choices for the filters. */
export async function getReportFilterOptions(): Promise<ReportFilterOptions> {
  const data = must("admin_report_options", await (await createClient()).rpc("admin_report_options")) as {
    cohorts: { id: string; name: string }[]; domains: string[];
  };
  return { cohorts: data.cohorts, domains: data.domains.map((d) => ({ id: d, name: DOMAIN_LABEL[d] ?? d.replace(/-/g, " ") })) };
}

/** The chosen report for these filters. */
export async function getReport(filters: ReportFilters): Promise<ReportTable> {
  const rows = must("admin_report", await (await createClient()).rpc("admin_report", toParams(filters))) as ReportTable["rows"];
  return { columns: REPORTS[filters.report].columns, rows };
}

/** Reads the rows again, writes the audit row and builds the file. */
export async function exportReport(filters: ReportFilters, format: ExportFormat): Promise<ExportFile> {
  const { title, columns } = REPORTS[filters.report];
  const rows = must("admin_export_report", await (await createClient()).rpc("admin_export_report", { ...toParams(filters), p_format: format })) as ReportTable["rows"];
  const table = [columns.map((c) => c.label), ...rows.map((r) => r.cells)];
  // "mentor-capacity-2026-12-29.csv" (today in IST).
  const today = new Date(currentTime() + IST_OFFSET).toISOString().slice(0, 10);
  return {
    fileName: `${title.toLowerCase().replace(/ /g, "-")}-${today}.${format}`,
    mimeType: format === "csv" ? "text/csv;charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    base64: (format === "csv" ? buildCsv(table) : buildXlsx(title, table)).toString("base64"),
  };
}
