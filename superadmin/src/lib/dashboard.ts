/**
 * Dashboard (SA-11, Superadmin PRD §6.1) — API seam. Server-only.
 *
 * Every number comes from the server; nothing is counted or invented in the browser.
 *
 * Data: the database function `admin_dashboard()`. It returns only the parts the caller's role
 * may see (Super Admin: all; Reviewer: applications and mentors; Viewer: no pending work).
 * "Under review" includes "Documents requested", and "Not selected" includes "Rejected",
 * because the Dashboard shows the seven PRD pipeline steps.
 */
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import type { ApplicationStatus } from "@/lib/status";

/** One "Pending actions" row: what is waiting and how many. */
export interface PendingItem {
  area: "requests" | "applications" | "mentor_approvals" | "support";
  count: number;
}

/** One "Alerts" row. */
export type DashboardAlert =
  | { kind: "link_missing"; requestId: string; startupName: string; sessionTitle: string }
  | { kind: "email_failed"; count: number };

export interface DashboardCohort {
  id: string;
  name: string;
  isDefault: boolean;
  disabled: boolean;
  applications: number;
}

export interface DashboardMentor {
  id: string;
  fullName: string;
  assigned: number;
  capacity: number;
}

export interface Dashboard {
  pending: PendingItem[];
  alerts: DashboardAlert[];
  byStatus: Record<ApplicationStatus, number>;
  cohorts: DashboardCohort[];
  mentors: DashboardMentor[];
}

/** The database answer, as it arrives. A count the role may not see is null. */
interface DashboardRow {
  counts: Record<PendingItem["area"], number | null>;
  link_missing: { request_id: string; startup: string; topic: string }[];
  emails_failed: number;
  by_status: Record<string, number>;
  cohorts: { id: string; name: string; is_default: boolean; disabled: boolean; applications: number }[];
  mentors: { id: string; name: string; assigned: number; capacity: number }[];
}

/** Everything the Dashboard shows, for the signed-in team member's role. */
export async function getDashboard(): Promise<Dashboard> {
  const d = must("admin_dashboard", await (await createClient()).rpc("admin_dashboard")) as DashboardRow;
  const n = (status: string) => d.by_status[status] ?? 0;
  return {
    pending: [
      { area: "requests", count: d.counts.requests ?? 0 },
      { area: "applications", count: d.counts.applications ?? 0 },
      { area: "mentor_approvals", count: d.counts.mentor_approvals ?? 0 },
      { area: "support", count: d.counts.support ?? 0 },
    ],
    alerts: [
      ...d.link_missing.map((s) => ({ kind: "link_missing" as const, requestId: s.request_id, startupName: s.startup, sessionTitle: s.topic })),
      ...(d.emails_failed > 0 ? [{ kind: "email_failed" as const, count: d.emails_failed }] : []),
    ],
    byStatus: {
      submitted: n("submitted"),
      under_review: n("under_review") + n("documents_requested"),
      shortlisted: n("shortlisted"),
      selected: n("selected"),
      waitlisted: n("waitlisted"),
      not_selected: n("not_selected") + n("rejected"),
      onboarded: n("onboarded"),
    },
    cohorts: d.cohorts.map((c) => ({ id: c.id, name: c.name, isDefault: c.is_default, disabled: c.disabled, applications: c.applications })),
    mentors: d.mentors.map((m) => ({ id: m.id, fullName: m.name, assigned: m.assigned, capacity: m.capacity })),
  };
}
