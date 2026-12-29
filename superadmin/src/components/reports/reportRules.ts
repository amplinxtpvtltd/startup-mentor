/**
 * Reports & Settings rules (prototype `reports-settings.html`), shared by the server page,
 * the client tabs and the server actions.
 *
 * Plain data and functions (no React, no server code), so every side reads the SAME rule.
 * Every value that comes from the address or the browser is checked against a fixed list
 * here; anything unknown falls back to the default. The server actions repeat each check.
 */
import type { AdminRole } from "@/lib/auth/rbac";
import { isRecordId } from "@/lib/ids";
import type { AuditFilters, AuditRange } from "@/lib/reports/audit";
import type { CohortPhase, ReportFilterOptions, ReportFilters, ReportName, ReportRange } from "@/lib/reports/reports";
import { adminRoutes } from "@/lib/routes";

/** The three tabs (`?tab=`). */
export type SettingsTab = "reports" | "team" | "audit";

/** One line under the tabs saying what the tab is for (prototype hints). */
export const TAB_HINTS: Record<SettingsTab, string> = {
  reports: "Pick a report, filter it and export it.",
  team: "Add people, change their role or deactivate them.",
  audit: "Every decision, change and export: who did what, when and why.",
};

/** Reads `?tab=`; anything unknown opens Reports. (The page also drops tabs the role may not see.) */
export function parseTab(value: string | undefined): SettingsTab {
  return value === "team" || value === "audit" ? value : "reports";
}

/** First value of a query parameter (`?a=1&a=2` → "1"). */
export function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

// ---------------------------------------------------------------- Reports tab

export const REPORT_OPTIONS: ReadonlyArray<{ value: ReportName; label: string }> = [
  { value: "applications", label: "Applications by cohort" },
  { value: "sessions", label: "Mentoring sessions" },
  { value: "capacity", label: "Mentor capacity" },
];
export const PHASE_OPTIONS: ReadonlyArray<{ value: CohortPhase | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
];
export const REPORT_RANGE_OPTIONS: ReadonlyArray<{ value: ReportRange; label: string }> = [
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "all", label: "All time" },
];
export const REPORT_DEFAULTS: ReportFilters = { report: "applications", cohort: "all", status: "all", domain: "all", range: "all" };

/**
 * Reads the report filters from the address. Cohort and domain must be one of the choices
 * the server listed (`options`), so a typed address can never send unknown values on.
 */
export function parseReportFilters(
  params: Partial<Record<"report" | "cohort" | "status" | "domain" | "range", string | string[]>>,
  options: ReportFilterOptions,
): ReportFilters {
  const report = one(params.report);
  const cohort = one(params.cohort);
  const status = one(params.status);
  const domain = one(params.domain);
  const range = one(params.range);
  return {
    report: REPORT_OPTIONS.some((o) => o.value === report) ? (report as ReportName) : REPORT_DEFAULTS.report,
    cohort: options.cohorts.some((c) => c.id === cohort) ? cohort : "all",
    status: status === "active" || status === "completed" ? status : "all",
    domain: options.domains.some((d) => d.id === domain) ? domain : "all",
    range: REPORT_RANGE_OPTIONS.some((o) => o.value === range) ? (range as ReportRange) : REPORT_DEFAULTS.range,
  };
}

/** Number of filters that differ from the default (badge on the mobile "Filters" button). */
export function reportFilterCount(f: ReportFilters): number {
  return (["cohort", "status", "domain", "range"] as const).filter((k) => f[k] !== REPORT_DEFAULTS[k]).length;
}

/** Address of the Reports tab with these filters (defaults left out). */
export function reportsHref(f: ReportFilters): string {
  const query = new URLSearchParams();
  (["report", "cohort", "status", "domain", "range"] as const).forEach((k) => {
    if (f[k] !== REPORT_DEFAULTS[k]) query.set(k, f[k]);
  });
  const extra = query.toString();
  return `${adminRoutes.reports("reports")}${extra ? `&${extra}` : ""}`;
}

// ---------------------------------------------------------------- Audit log tab

export const AUDIT_RANGE_OPTIONS: ReadonlyArray<{ value: AuditRange; label: string }> = [
  { value: "30d", label: "Last 30 days" },
  { value: "7d", label: "Last 7 days" },
  { value: "90d", label: "Last 90 days" },
];
export const AUDIT_DEFAULTS: AuditFilters = { person: "all", action: "all", range: "30d", page: 1 };

/**
 * Reads the audit filters from the address. Person and action are id-like strings (the
 * database matches them as parameters); range must be one of the fixed choices.
 */
export function parseAuditFilters(params: Partial<Record<"person" | "action" | "range" | "page", string | string[]>>): AuditFilters {
  const person = one(params.person);
  const action = one(params.action);
  const range = one(params.range);
  const page = Number.parseInt(one(params.page), 10);
  return {
    person: isRecordId(person) ? person : "all",
    action: /^[a-z0-9_.-]{1,64}$/.test(action) ? action : "all",
    range: AUDIT_RANGE_OPTIONS.some((o) => o.value === range) ? (range as AuditRange) : AUDIT_DEFAULTS.range,
    page: Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1,
  };
}

/** Number of audit filters that differ from the default. */
export function auditFilterCount(f: AuditFilters): number {
  return (["person", "action", "range"] as const).filter((k) => f[k] !== AUDIT_DEFAULTS[k]).length;
}

/** Address of the Audit log tab with these filters (defaults left out). */
export function auditHref(f: AuditFilters): string {
  const query = new URLSearchParams();
  (["person", "action", "range"] as const).forEach((k) => {
    if (f[k] !== AUDIT_DEFAULTS[k]) query.set(k, f[k]);
  });
  if (f.page > 1) query.set("page", String(f.page));
  const extra = query.toString();
  return `${adminRoutes.reports("audit")}${extra ? `&${extra}` : ""}`;
}

// ---------------------------------------------------------------- Team and roles tab

/** The three role cards in "Change role" and the Role drop-down (PRD §2.1 wording). */
export const ROLE_CHOICES: ReadonlyArray<{ value: AdminRole; label: string; description: string }> = [
  { value: "super_admin", label: "Super Admin", description: "Full access: every page, team and settings." },
  { value: "reviewer", label: "Reviewer", description: "Applications, onboarding and mentors." },
  { value: "viewer", label: "Viewer", description: "Dashboards and reports, read-only." },
];

/** True for one of the three admin roles (the browser could send anything). */
export function isAdminRole(value: unknown): value is AdminRole {
  return value === "super_admin" || value === "reviewer" || value === "viewer";
}

/** Longest name and email the invite form accepts. */
export const NAME_MAX = 80;
export const EMAIL_MAX = 254;

