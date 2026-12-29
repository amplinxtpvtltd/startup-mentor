/**
 * Profile edits tab + Profile edit detail (SA-13, Superadmin PRD §6.3) — API seam. Server-only.
 *
 * A startup asks to change a key detail (name, category, stage or a company document). Each ask is
 * one `requests` row with `type = profile_change` and one field.
 *
 * Data: `admin_list_profile_edits` and `admin_decide_profile_edit` (Super Admin and Reviewer only).
 * Approve writes the new value, or the new file, onto the live profile in the same transaction as the
 * decision, the bell notification and the audit row. An approved file is saved as verified.
 * Edits the startup cancelled itself are not listed.
 */
import { toMs } from "@/lib/supabase/result";
import { callDb, emailStartup, isUuid, signedFileLink, type DecisionAnswer } from "./db";
import { optionLabel } from "./display";
import { PAGE_SIZE, type Outcome, type Page, type ProfileEditDetail, type ProfileEditRow, type ProfileEditStatus } from "./types";

interface EditAnswer {
  id: string;
  startup: string;
  founder: string | null;
  status: ProfileEditStatus;
  /** "name", "category", "stage" or "doc:<type>". */
  key: string;
  field: string;
  from: string | null;
  to: string;
  reason: string | null;
  created_at: string;
}

/** Category and stage are stored as keys ("mvp"): show their words. */
function valueText(key: string, value: string | null): string {
  if (!value) return key.startsWith("doc:") ? "Not uploaded" : "—";
  return key === "category" || key === "stage" ? optionLabel(key, value) : value;
}

function toDetail(e: EditAnswer): ProfileEditDetail {
  return {
    id: e.id,
    startupName: e.startup,
    founderName: e.founder ?? "",
    fields: [e.field],
    requestedAt: toMs(e.created_at),
    status: e.status,
    changes: [{ field: e.field, current: valueText(e.key, e.from), requested: valueText(e.key, e.to) }],
    hasFile: e.key.startsWith("doc:"),
    rejectionReason: e.reason,
  };
}

async function readEdits(args: { p_id: string | null; p_q: string | null; p_page: number }): Promise<Page<ProfileEditDetail>> {
  const page = await callDb<Page<EditAnswer>>("admin_list_profile_edits", { ...args, p_size: PAGE_SIZE });
  return { total: page.total, rows: page.rows.map(toDetail) };
}

/** Profile edit requests, paged on the server. */
export async function listProfileEdits(filters: { q?: string; page: number }): Promise<Page<ProfileEditRow>> {
  return readEdits({ p_id: null, p_q: filters.q ?? null, p_page: filters.page });
}

/** One profile edit request, or null when there is none with this id. */
export async function getProfileEdit(id: string): Promise<ProfileEditDetail | null> {
  if (!isUuid(id)) return null;
  return (await readEdits({ p_id: id, p_q: null, p_page: 1 })).rows[0] ?? null;
}

/** Saves the decision, then emails the startup. */
async function decide(id: string, approve: boolean, reason: string | null): Promise<Outcome> {
  if (!isUuid(id)) return "not_found";
  const answer = await callDb<DecisionAnswer>("admin_decide_profile_edit", { p_id: id, p_approve: approve, p_reason: reason });
  if (answer.result === "ok") {
    emailStartup(answer, {
      template: approve ? "profile_change_approved" : "profile_change_rejected",
      subject: approve ? "Your profile change is approved" : "Your profile change was not approved",
      lines: approve ? [`${answer.field}: the new value is now on the profile of ${answer.startup}.`] : [`${answer.field} of ${answer.startup} stays as it was.`, `Reason: ${reason}`],
      label: "View your profile",
      path: "/startup/profile",
    });
  }
  return answer.result;
}

/** Approve: the startup's profile takes the new value. */
export async function approveProfileEdit(id: string): Promise<Outcome> {
  return decide(id, true, null);
}

/** Reject with a reason the startup sees. */
export async function rejectProfileEdit(id: string, reason: string): Promise<Outcome> {
  return decide(id, false, reason);
}

/** A short-lived signed link to the new file of a document edit, or null when the edit has no file. */
export async function getProfileEditDocumentUrl(id: string, download: boolean): Promise<string | null> {
  if (!isUuid(id)) return null;
  return signedFileLink("startup-docs", await callDb("admin_open_profile_edit_document", { p_id: id }), download);
}
