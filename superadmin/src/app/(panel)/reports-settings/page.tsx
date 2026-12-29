/**
 * Reports & Settings (SA-19, Superadmin PRD §6.9; prototype `reports-settings.html`,
 * Screens 26 Reports · 27 Team and roles · 28 Audit log). Tab in the address: `?tab=reports|team|audit`.
 *
 * Server Component. Role rules (PRD §4.2):
 *  - Super Admin: all three tabs; may export and manage the team.
 *  - Viewer: Reports tab only, read-only, no export (PRD open question 4: denied until confirmed).
 *  - Team and roles + Audit log are Super Admin only (`canSeeTeamAndAudit`): the tabs are hidden
 *    AND refused here — a Viewer opening `?tab=audit` gets the Reports tab, and that tab's data
 *    is never loaded for them.
 * Only the open tab's data is loaded (filters, sorting and paging happen on the server).
 */
import type { Metadata } from "next";
import { AuditTab } from "@/components/reports/AuditTab";
import { ReportsTab } from "@/components/reports/ReportsTab";
import { SETTINGS_PANEL_ID, SettingsTabs } from "@/components/reports/SettingsTabs";
import { TeamTab } from "@/components/reports/TeamTab";
import { one, parseAuditFilters, parseReportFilters, parseTab } from "@/components/reports/reportRules";
import { canEdit, canSeeTeamAndAudit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { AUDIT_PAGE_SIZE, getAuditLog } from "@/lib/reports/audit";
import { getReport, getReportFilterOptions } from "@/lib/reports/reports";
import { getTeam } from "@/lib/reports/team";

export const metadata: Metadata = { title: "Reports & Settings" };

type Params = Partial<Record<"tab" | "report" | "cohort" | "status" | "domain" | "range" | "person" | "action" | "page", string | string[]>>;

export default async function ReportsSettingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await requireSection("reports"); // role check first
  const params = await searchParams;
  const teamAndAudit = canSeeTeamAndAudit(session.role);
  // Server-side refusal: a role without Team / Audit access always gets the Reports tab.
  const requested = parseTab(one(params.tab));
  const tab = teamAndAudit ? requested : "reports";

  return (
    <div className="max-w-6xl">
      <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Reports &amp; Settings</h1>
      <p className="text-body-sm lg:text-body-md text-on-surface-variant mt-1">
        {teamAndAudit ? "View reports, manage your team and see the audit log." : "View reports, read-only."}
      </p>

      <SettingsTabs tab={tab} showTeamAndAudit={teamAndAudit} />

      <div id={SETTINGS_PANEL_ID} role="tabpanel">
        {tab === "reports" && <ReportsPanel params={params} canExport={canEdit(session.role, "reports")} />}
        {tab === "team" && <TeamPanel selfId={session.userId} />}
        {tab === "audit" && <AuditPanel params={params} />}
      </div>
    </div>
  );
}

/** Reports tab: filter choices from the server, then the chosen report. */
async function ReportsPanel({ params, canExport }: { params: Params; canExport: boolean }) {
  const options = await getReportFilterOptions();
  const filters = parseReportFilters(params, options);
  const table = await getReport(filters);
  return <ReportsTab options={options} filters={filters} table={table} canExport={canExport} />;
}

/** Team and roles tab (Super Admin only; the page never renders it for other roles). */
async function TeamPanel({ selfId }: { selfId: string }) {
  const members = await getTeam();
  return <TeamTab members={members} selfId={selfId} />;
}

/** Audit log tab (Super Admin only, read-only). */
async function AuditPanel({ params }: { params: Params }) {
  const filters = parseAuditFilters(params);
  const log = await getAuditLog(filters);
  return <AuditTab log={log} filters={filters} pageSize={AUDIT_PAGE_SIZE} now={currentTime()} />;
}
