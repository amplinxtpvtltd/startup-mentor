/**
 * Audit log (SA-19 tab, Superadmin PRD §6.9, §9; System Design §11; prototype
 * `reports-settings.html`, Screen 28) — API seam. Server-only. Super Admin only. Read-only.
 *
 * "Every decision, change and export: who did what, when and why."
 *
 * Data: `audit_log` is append-only (a database trigger refuses updates and deletes) and only database
 * functions write to it. `admin_audit_log(...)` filters and pages it, newest first, Super Admin only.
 * Action keys look like "cohort.default_set"; `actionLabel` turns them into words.
 */
import { must, toMs } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";

/** Date range filter (prototype default: last 30 days). */
export type AuditRange = "7d" | "30d" | "90d";

/** Filters from the address (`?tab=audit&person=…&action=…&range=7d&page=2`), already checked. */
export interface AuditFilters {
  /** Team member id, or "all". */
  person: string;
  /** Action key (e.g. "role_changed"), or "all". */
  action: string;
  range: AuditRange;
  /** 1-based page. */
  page: number;
}

/** One log entry. */
export interface AuditEntry {
  id: string;
  /** When it happened (ms since 1970, UTC). */
  at: number;
  /** Who did it (name at the time). */
  actorName: string;
  /** What, in words: "Accepted session request". */
  action: string;
  /** Which item: "SiteSense IoT → Sunita Rao". */
  details: string;
  /** Why, when the decision needed a reason; null otherwise. */
  reason: string | null;
}

/** One page of the log, the total and the filter choices. */
export interface AuditPage {
  rows: AuditEntry[];
  total: number;
  people: { value: string; label: string }[];
  actions: { value: string; label: string }[];
}

/** How many entries one page shows. */
export const AUDIT_PAGE_SIZE = 50;

/** "mentor_assignments" → "Mentor assignments". */
const words = (key: string) => key.replace(/[._]+/g, " ").replace(/^./, (c) => c.toUpperCase());

/** "cohort.default_set" → "Cohort: default set". */
function actionLabel(key: string): string {
  const [area = key, ...rest] = key.split(".");
  return rest.length > 0 ? `${words(area)}: ${rest.join(" ").replace(/_/g, " ")}` : words(area);
}

/** The person filter comes from the address: anything that is not an id means "everyone". */
const isUuid = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

/** The audit log page for these filters, newest first. */
export async function getAuditLog(filters: AuditFilters): Promise<AuditPage> {
  const { person, action, range, page } = filters;
  const days = { "7d": 7, "30d": 30, "90d": 90 }[range];
  const data = must("admin_audit_log", await (await createClient()).rpc("admin_audit_log", {
    p_person: isUuid(person) ? person : null,
    p_action: action === "all" ? null : action,
    p_since: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
    p_page: page,
    p_size: AUDIT_PAGE_SIZE,
  })) as {
    total: number;
    rows: { id: number; at: string; actor: string | null; action: string; entity: string; summary: string | null; reason: string | null }[];
    people: { id: string; name: string }[];
    actions: string[];
  };
  return {
    total: data.total,
    rows: data.rows.map((r) => ({
      id: String(r.id),
      at: toMs(r.at),
      actorName: r.actor ?? "System",
      action: actionLabel(r.action),
      details: r.summary ?? words(r.entity),
      reason: r.reason,
    })),
    people: data.people.map((p) => ({ value: p.id, label: p.name })),
    actions: data.actions.map((a) => ({ value: a, label: actionLabel(a) })),
  };
}
