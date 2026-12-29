/**
 * Mentors (SA-14, Superadmin PRD §6.4) — API seam. Server-only: import from server pages and actions only.
 *
 * Data comes from the `admin_*` functions of migration `20261229140000_admin_mentors_users.sql`, called as
 * the signed-in team member. Each one checks the role (Super Admin or Reviewer), locks the record, and saves
 * the change, its audit row and the mentor's bell notification together.
 *
 * Invite mentor, Add mentor and sign-in details are in `./accounts.ts`.
 */
import type { DocumentStatus, RequestStatus } from "@/lib/status";
import { supabaseSettings } from "@/lib/supabase/env";
import { must, toMs, toMsOrNull } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { domainLabels, experienceLabel } from "./catalog";
import { mailAssociationDecision, mailOnboardingDecision } from "./mails";
import {
  type ApprovalDetail,
  type ApprovalRow,
  type ApprovalStatus,
  type AssociationDetail,
  type AssociationKind,
  type AssociationRow,
  CHANGE_ITEMS,
  type ChangeItem,
  ENGAGEMENT_LABEL,
  type EngagementModel,
  type InviteRow,
  type MentorTabCounts,
  type Paged,
  type ProfileChange,
  type SignInMethod,
  type StoredDocument,
} from "./model";

/** Search text and page for a mentors list. */
export interface ListQuery {
  q: string;
  page: number;
  size: number;
}

/** Ids in an address can be hand-typed: anything that is not a UUID is simply "not found". */
export const isUuid = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

/** Calls one database function as the signed-in team member. The caller states the type of the answer. */
export async function call(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  return must(name, await (await createClient()).rpc(name, args));
}

// ---------- Lists ----------

/** Waiting approvals and association requests (the same numbers as the menu badge). */
export async function getMentorTabCounts(): Promise<MentorTabCounts> {
  const counts = (await call("admin_shell_counts")) as { mentor_approvals: number | null; users: number | null };
  const approvals = counts.mentor_approvals ?? 0;
  // `users` counts both tabs together.
  return { approvalsPending: approvals, associationsPending: Math.max(0, (counts.users ?? 0) - approvals) };
}

/** Invite tab: emailed invitations, and mentors the team added directly. */
export async function listMentorInvites(query: ListQuery): Promise<Paged<InviteRow>> {
  const list = (await call("admin_mentor_invites", { p_q: query.q, p_page: query.page, p_size: query.size })) as {
    total: number;
    rows: { kind: "invitation" | "admin_added"; id: string; name: string; email: string; at: string; status: "sent" | "accepted" | "expired" | null; method: SignInMethod | null }[];
  };
  return {
    total: list.total,
    rows: list.rows.map((r) =>
      r.kind === "invitation"
        ? { kind: "invitation", id: r.id, name: r.name, email: r.email, sentAt: toMs(r.at), status: r.status ?? "sent" }
        : { kind: "admin_added", id: r.id, mentorId: r.id, name: r.name, email: r.email, addedAt: toMs(r.at), method: r.method ?? "password" },
    ),
  };
}

type RequestType = "mentor_onboarding" | "profile_change" | "association";
type DbRequestStatus = "pending" | "accepted" | "rejected" | "withdrawn" | "changes_requested" | "not_approved";

async function listRequests(tab: "approve" | "association", query: ListQuery) {
  return (await call("admin_mentor_requests", { p_tab: tab, p_q: query.q, p_page: query.page, p_size: query.size })) as {
    total: number;
    rows: { id: string; name: string; type: RequestType; kind: AssociationKind | null; status: DbRequestStatus; at: string }[];
  };
}

/** Database words → the words of the Approve tab. A rejected profile change reads "Not approved". */
function approvalStatus(status: DbRequestStatus): ApprovalStatus {
  if (status === "pending") return "pending_approval";
  return status === "rejected" ? "not_approved" : status;
}

/** Association requests only ever have the four shared request statuses. */
function associationStatus(status: DbRequestStatus): RequestStatus {
  return status === "changes_requested" || status === "not_approved" ? "rejected" : status;
}

export async function listMentorApprovals(query: ListQuery): Promise<Paged<ApprovalRow>> {
  const list = await listRequests("approve", query);
  return {
    total: list.total,
    rows: list.rows.map((r) => ({
      id: r.id,
      mentorName: r.name,
      type: r.type === "mentor_onboarding" ? "onboarding" : "profile_change",
      submittedAt: toMs(r.at),
      status: approvalStatus(r.status),
    })),
  };
}

export async function listMentorAssociations(query: ListQuery): Promise<Paged<AssociationRow>> {
  const list = await listRequests("association", query);
  return {
    total: list.total,
    rows: list.rows.map((r) => ({ id: r.id, mentorName: r.name, kind: r.kind ?? "renew", submittedAt: toMs(r.at), status: associationStatus(r.status) })),
  };
}

// ---------- Details (null = no such record → the page shows Not found) ----------

type DbModel = "pro-bono" | "paid" | "equity";

/** One request with its mentor (`admin_mentor_request`). */
interface RequestRecord {
  id: string;
  type: RequestType;
  status: DbRequestStatus;
  payload: {
    key?: string; // profile change: 'organisation' or 'model'
    from?: string | null;
    to?: string | null;
    fromNote?: string | null;
    toNote?: string | null;
    kind?: AssociationKind; // association
    note?: string;
    items?: { item: string }[]; // onboarding: what the team asked to change
  };
  reason: string | null;
  note: string | null;
  at: string;
  mentor_id: string;
  name: string;
  email: string;
  phone: string | null;
  designation: string | null;
  organisation: string | null;
  experience: string | null;
  city: string | null;
  domains: string[];
  other_domains: string[];
  skills: string[];
  model: DbModel;
  hours: number | null;
  capacity: number;
  term_end: string | null;
  open_startups: number;
  documents: { id: string; type: "nda" | "moa"; name: string; status: DocumentStatus; reason: string | null; infected: boolean }[];
}

async function getRequest(id: string): Promise<RequestRecord | null> {
  return isUuid(id) ? ((await call("admin_mentor_request", { p_id: id })) as RequestRecord | null) : null;
}

const modelOf = (value: DbModel): EngagementModel["model"] => (value === "pro-bono" ? "pro_bono" : value);

/** Null until the mentor filled in the hours: before that the row only holds default values. */
function engagementOf(r: RequestRecord): EngagementModel | null {
  return r.hours === null ? null : { model: modelOf(r.model), hoursPerMonth: r.hours, maxStartups: r.capacity };
}

function documentsOf(r: RequestRecord): StoredDocument[] {
  return r.documents.map((d) => ({
    id: d.id,
    label: d.type === "nda" ? "Signed NDA" : "Signed MoA",
    fileName: d.name,
    status: d.status,
    reason: d.reason,
    infected: d.infected,
  }));
}

/** Old → new value of a profile change. The engagement model carries its note ("Paid (₹5,000 a session)"). */
function changesOf(p: RequestRecord["payload"]): ProfileChange[] {
  if (p.key === "organisation") return [{ field: "organisation", from: p.from ?? "", to: p.to ?? "" }];
  if (p.key !== "model") return [];
  const text = (value: string | null | undefined, note: string | null | undefined) =>
    value ? `${ENGAGEMENT_LABEL[modelOf(value as DbModel)]}${note ? ` (${note})` : ""}` : "";
  return [{ field: "engagement_model", from: text(p.from, p.fromNote), to: text(p.to, p.toNote) }];
}

/** An onboarding or a profile change, for the Mentor review page. */
export async function getMentorApproval(id: string): Promise<ApprovalDetail | null> {
  const r = await getRequest(id);
  if (!r || r.type === "association") return null;
  const asked = (r.payload.items ?? []).map((x) => x.item);
  return {
    id: r.id,
    mentorId: r.mentor_id,
    mentorName: r.name,
    type: r.type === "mentor_onboarding" ? "onboarding" : "profile_change",
    status: approvalStatus(r.status),
    submittedAt: toMs(r.at),
    designation: r.designation ?? "",
    organisation: r.organisation ?? "",
    experience: experienceLabel(r.experience),
    city: r.city ?? "",
    expertise: [...domainLabels(r.domains), ...r.other_domains, ...r.skills],
    engagement: engagementOf(r),
    email: r.email,
    phone: r.phone ?? "",
    documents: documentsOf(r),
    changes: r.type === "profile_change" ? changesOf(r.payload) : [],
    requestedChanges: r.status === "changes_requested" ? { items: CHANGE_ITEMS.filter((item) => asked.includes(item)), note: r.note ?? "" } : null,
    reason: r.reason,
  };
}

/** A renew / extend / close request, for the Association page. */
export async function getAssociationRequest(id: string): Promise<AssociationDetail | null> {
  const r = await getRequest(id);
  if (!r || r.type !== "association") return null;
  const kind = r.payload.kind ?? "renew";
  return {
    id: r.id,
    mentorId: r.mentor_id,
    mentorName: r.name,
    kind,
    status: associationStatus(r.status),
    submittedAt: toMs(r.at),
    engagement: engagementOf(r),
    endsAt: toMsOrNull(r.term_end),
    openStartups: r.open_startups,
    documents: kind === "close" ? [] : documentsOf(r),
    note: r.payload.note || null,
    reason: r.reason,
  };
}

/**
 * A signed address (5 minutes) for one NDA / MoA, or null when it does not exist or failed the virus scan.
 * The database function checks the role and writes who opened the file; Storage checks the role again.
 */
export async function getMentorDocumentUrl(documentId: string, download: boolean): Promise<string | null> {
  if (!isUuid(documentId)) return null;
  const file = (await call("admin_open_mentor_document", { p_id: documentId })) as { path: string; name: string } | null;
  if (!file) return null;
  const { data, error } = await (await createClient()).storage.from("mentor-docs").createSignedUrl(file.path, 300, download ? { download: file.name } : undefined);
  if (error) throw new Error(`createSignedUrl: ${error.message}`);
  // The browser is sent to this address, so it must be our own Supabase server.
  if (new URL(data.signedUrl).origin !== new URL(supabaseSettings().url).origin) throw new Error("createSignedUrl: unexpected address");
  return data.signedUrl;
}

// ---------- Decisions ----------

/**
 * Result of a decision. `not_pending` = someone already decided it (or the id is unknown); `blocked` = the
 * mentor's account is blocked; `infected_document` = a signed file failed the virus scan.
 */
export type DecisionResult = { status: "done" } | { status: "not_pending" } | { status: "blocked" } | { status: "infected_document" };

/** Onboarding and profile changes. An onboarding result is also emailed; a profile change shows in the bell. */
async function decideRequest(id: string, decision: "approve" | "changes" | "reject", items: readonly ChangeItem[], text: string): Promise<DecisionResult> {
  if (!isUuid(id)) return { status: "not_pending" };
  const answer = (await call("admin_decide_mentor_request", { p_id: id, p_decision: decision, p_items: [...items], p_text: text || null })) as {
    outcome: DecisionResult["status"];
    type?: RequestType;
    full_name?: string;
    email?: string;
  };
  if (answer.outcome === "done" && answer.type === "mentor_onboarding" && answer.email) {
    mailOnboardingDecision({ name: answer.full_name ?? "", email: answer.email }, decision, text);
  }
  return { status: answer.outcome };
}

export async function approveMentor(approvalId: string): Promise<DecisionResult> {
  return decideRequest(approvalId, "approve", [], "");
}

export async function requestMentorChanges(approvalId: string, items: readonly ChangeItem[], note: string): Promise<DecisionResult> {
  return decideRequest(approvalId, "changes", items, note);
}

export async function notApproveMentor(approvalId: string, reason: string): Promise<DecisionResult> {
  return decideRequest(approvalId, "reject", [], reason);
}

/** Renew / extend / close. `open_startups` = a Close while the mentor still has New or Active startups. */
export async function decideAssociation(
  requestId: string,
  decision: { kind: "approve" } | { kind: "reject"; reason: string },
): Promise<DecisionResult | { status: "open_startups" }> {
  if (!isUuid(requestId)) return { status: "not_pending" };
  const approve = decision.kind === "approve";
  const answer = (await call("admin_decide_association", { p_id: requestId, p_approve: approve, p_reason: decision.kind === "reject" ? decision.reason : null })) as {
    outcome: "done" | "not_pending" | "blocked" | "open_startups";
    kind?: AssociationKind;
    full_name?: string;
    email?: string;
    message?: string;
  };
  if (answer.outcome === "done" && answer.email && answer.kind) {
    mailAssociationDecision({ name: answer.full_name ?? "", email: answer.email }, answer.kind, approve, answer.message ?? "");
  }
  return { status: answer.outcome };
}
