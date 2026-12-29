/**
 * Requests (SA-01 inbox, SA-02 detail, SA-03 accept & schedule, SA-04 reject;
 * Superadmin PRD §3 connection rule, §5, §8, §9) — API seam. Server-only: call these
 * functions from server pages and server actions only.
 *
 * Browser-safe rules (tabs, reject reasons, form checks, page size) live in
 * `src/components/requests/rules.ts`, because this file imports server-only code.
 *
 * How it works: database functions of the migration admin_requests_monitoring_investors, called as the
 * signed-in person. Each one checks the role first (Super Admin only; Reviewer is PRD open question 4).
 *  - `admin_list_requests`, `admin_get_request`: search, filters, paging and counts happen in the database.
 *  - `admin_accept_request`, `admin_reject_request`, `admin_set_session_link`: each is ONE transaction. It locks the
 *    request (two admins cannot both decide) and the mentor (capacity can never be passed), saves the result,
 *    the bell notifications and the audit row, and returns an outcome word.
 *  - The same notifications are then emailed. An email that fails is in `email_log` and on the Dashboard;
 *    the decision itself stays saved.
 */
import { after } from "next/server";
import { REQUESTS_PAGE_SIZE, REQUEST_TABS } from "@/components/requests/rules";
import { sendMail } from "@/lib/server/mailer";
import { categoryLabel, stageLabel } from "@/lib/startupLabels";
import type { OfferStatus, RequestStatus } from "@/lib/status";
import { requiredSetting } from "@/lib/supabase/env";
import { must, toMs } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

/** Request kinds, as stored in `requests.type` (only the four shown in this inbox). */
export type RequestKind = "session" | "investor_intro" | "offer_to_mentor" | "reschedule_cancel";

/** Inbox tabs, as kept in the address (`?tab=`). Same ids as the prototype's hash tabs. */
export type RequestTab = "sessions" | "intros" | "offers" | "reschedule";

/** A person or company shown by name (ids are used for links and filters). */
export interface NamedRef {
  id: string;
  name: string;
}

/** Mentor capacity: startups assigned now out of the maximum the mentor chose. */
export interface Capacity {
  assigned: number;
  max: number;
}

/** Reschedule or cancel (the "Request" column of the Change or cancel tab). */
export type SessionChange = "reschedule" | "cancel";

// ---------------------------------------------------------------------------
// Inbox (SA-01)
// ---------------------------------------------------------------------------

/** Fields every inbox row has. `receivedAt` = when the request arrived (ms, UTC). */
interface RowBase {
  id: string;
  receivedAt: number;
}

/** Startup → Mentor: a startup asks for a session (no date / time). */
export interface SessionRequestRow extends RowBase {
  kind: "session";
  status: RequestStatus;
  startup: NamedRef;
  /** Name of the startup's primary contact (AmpliNxt only). */
  contactName: string;
  mentor: NamedRef;
  capacity: Capacity;
  agenda: string;
}

/** Investor → Startup: an investor asks to meet a startup. */
export interface IntroRequestRow extends RowBase {
  kind: "investor_intro";
  status: RequestStatus;
  investor: NamedRef;
  firm: string;
  startup: NamedRef;
  note: string;
}

/** Mentor → Startup: a mentor offers to mentor a startup (the startup never sees it). */
export interface OfferRequestRow extends RowBase {
  kind: "offer_to_mentor";
  status: OfferStatus;
  mentor: NamedRef;
  startup: NamedRef;
  focusAreas: string[];
  capacity: Capacity;
}

/** Change or cancel: a startup or mentor asks to move or cancel a session. */
export interface RescheduleRequestRow extends RowBase {
  kind: "reschedule_cancel";
  status: RequestStatus;
  startup: NamedRef;
  contactName: string;
  mentor: NamedRef;
  sessionTitle: string;
  change: SessionChange;
}

export type RequestRow = SessionRequestRow | IntroRequestRow | OfferRequestRow | RescheduleRequestRow;

/** Inbox query, read from the address by the page and checked before it gets here. */
export interface RequestQuery {
  tab: RequestTab;
  /** A status value of the tab's kind, or null for all. */
  status: string | null;
  /** Received in the last N days, or null for any time. */
  days: 7 | 30 | null;
  startupId: string | null;
  mentorId: string | null;
  investorId: string | null;
  /** Free-text search (startup, contact, mentor, investor, firm). Empty = none. */
  q: string;
  /** 1-based page number. */
  page: number;
}

export interface RequestInbox {
  rows: RequestRow[];
  /** Rows matching the filters (for paging). */
  total: number;
  /** Every request of this tab, ignoring filters (0 = empty inbox, Screen E5). */
  tabTotal: number;
  /** Pending requests per tab (counts next to the tab labels). */
  pendingByTab: Record<RequestTab, number>;
  /** Names for the Startup / Mentor / Investor filters (every tab, so they stay put). */
  filterOptions: { startups: NamedRef[]; mentors: NamedRef[]; investors: NamedRef[] };
}

/** One row as `admin_list_requests` returns it. Names that do not belong to the kind are null. */
interface DbRow {
  id: string;
  status: string;
  created_at: string;
  payload: Payload;
  startup_id: string;
  startup_name: string;
  contact_name: string | null;
  mentor_id: string;
  mentor_name: string;
  capacity: number;
  assigned: number;
  investor_id: string;
  investor_name: string;
  firm: string;
  session_topic: string;
}

/**
 * What the sender wrote (`requests.payload`). Keys come from the functions that create the request:
 * session { agenda } · offer { focus, note } · change { kind, reason, note } · intro { message }.
 */
interface Payload {
  agenda?: string;
  focus?: string[];
  note?: string;
  message?: string;
  kind?: SessionChange;
  reason?: string;
}

/** Turns a database row into the row of its tab. */
function toRow(kind: RequestKind, r: DbRow): RequestRow {
  const base = { id: r.id, receivedAt: toMs(r.created_at) };
  const startup = { id: r.startup_id, name: r.startup_name };
  const mentor = { id: r.mentor_id, name: r.mentor_name };
  const capacity = { assigned: r.assigned, max: r.capacity };
  const status = r.status as RequestStatus;
  switch (kind) {
    case "session":
      return { ...base, kind, status, startup, contactName: r.contact_name ?? "", mentor, capacity, agenda: r.payload.agenda ?? "" };
    case "investor_intro":
      return { ...base, kind, status, investor: { id: r.investor_id, name: r.investor_name }, firm: r.firm, startup, note: introMessage(r.payload) };
    case "offer_to_mentor":
      return { ...base, kind, status: r.status as OfferStatus, mentor, startup, focusAreas: r.payload.focus ?? [], capacity };
    case "reschedule_cancel":
      return { ...base, kind, status, startup, contactName: r.contact_name ?? "", mentor, sessionTitle: r.session_topic, change: changeOf(r.payload) };
  }
}

const introMessage = (p: Payload): string => p.message ?? p.note ?? "";
const changeOf = (p: Payload): SessionChange => (p.kind === "cancel" ? "cancel" : "reschedule");

/** One page of the inbox for the given tab and filters. */
export async function listRequests(query: RequestQuery): Promise<RequestInbox> {
  const kindOf = (tab: RequestTab): RequestKind => REQUEST_TABS.find((t) => t.id === tab)?.kind ?? "session";
  // A hand-typed id that is not a real one cannot match anything: it is dropped, like any unknown filter.
  const id = (value: string | null) => (value && isUuid(value) ? value : null);
  const kind = kindOf(query.tab);
  const data = must("admin_list_requests", await (await createClient()).rpc("admin_list_requests", {
    p_type: kind,
    p_status: query.status,
    p_days: query.days,
    p_startup: id(query.startupId),
    p_mentor: id(query.mentorId),
    p_investor: id(query.investorId),
    p_q: query.q,
    p_page: query.page,
    p_size: REQUESTS_PAGE_SIZE,
  })) as {
    rows: DbRow[]; total: number; tab_total: number; pending: Partial<Record<RequestKind, number>>;
    startups: NamedRef[]; mentors: NamedRef[]; investors: NamedRef[];
  };
  const pending = (tab: RequestTab) => data.pending[kindOf(tab)] ?? 0;
  return {
    rows: data.rows.map((r) => toRow(kind, r)),
    total: data.total,
    tabTotal: data.tab_total,
    pendingByTab: { sessions: pending("sessions"), intros: pending("intros"), offers: pending("offers"), reschedule: pending("reschedule") },
    filterOptions: { startups: data.startups, mentors: data.mentors, investors: data.investors },
  };
}

// ---------------------------------------------------------------------------
// Detail (SA-02)
// ---------------------------------------------------------------------------

/** The startup's one-page profile. Empty fields are left out on screen. */
export interface StartupProfile {
  id: string;
  name: string;
  /** Short line under the name, e.g. "Construction robotics · MVP · Pune". */
  summary: string;
  tagline: string | null;
  problem: string | null;
  solution: string | null;
  customers: string | null;
  traction: string | null;
}

/** The startup's primary contact (Startup Step 6). Visible to AmpliNxt only. */
export interface PrimaryContact {
  name: string;
  email: string;
  phone: string;
}

export interface MentorSummary {
  id: string;
  name: string;
  /** Job title; may be empty. */
  title: string;
  capacity: Capacity;
}

export interface InvestorSummary {
  id: string;
  name: string;
  firm: string;
  /** Contact details: AmpliNxt only. */
  email: string;
  phone: string;
}

/** The meeting an accepted request created or moved. */
export interface ScheduledMeeting {
  startsAt: number;
  durationMinutes: number;
  /** https link, or null = "Link missing" (allowed, PRD §3). */
  link: string | null;
}

/** What was decided (null while pending). */
export interface RequestDecision {
  decidedAt: number;
  /** Reject reason (also "Not this time" for offers). */
  reason: string | null;
  note: string | null;
  /** Set when the acceptance scheduled (or re-scheduled) a meeting. */
  meeting: ScheduledMeeting | null;
  /** True when the acceptance also assigned the mentor to the startup. */
  assignedMentor: boolean;
}

interface DetailBase {
  id: string;
  receivedAt: number;
  decision: RequestDecision | null;
}

export interface SessionRequestDetail extends DetailBase {
  kind: "session";
  status: RequestStatus;
  startup: StartupProfile;
  contact: PrimaryContact;
  agenda: string;
  focusAreas: string[];
  mentor: MentorSummary;
  /** First session with this mentor: accepting also assigns the mentor (capacity checked). */
  firstSession: boolean;
}

export interface IntroRequestDetail extends DetailBase {
  kind: "investor_intro";
  status: RequestStatus;
  investor: InvestorSummary;
  note: string;
  startup: StartupProfile;
}

export interface OfferRequestDetail extends DetailBase {
  kind: "offer_to_mentor";
  status: OfferStatus;
  mentor: MentorSummary;
  /** "Why are you a good fit?" (30–500 characters, checked when the mentor sent it). */
  note: string;
  focusAreas: string[];
  startup: StartupProfile;
}

export interface RescheduleRequestDetail extends DetailBase {
  kind: "reschedule_cancel";
  status: RequestStatus;
  startup: StartupProfile;
  contact: PrimaryContact;
  mentor: MentorSummary;
  change: SessionChange;
  /** Why the sender asks, for AmpliNxt only (the other side never sees it). */
  askReason: string;
  askNote: string;
  /** The session to move or cancel, at its current time. `link` = its meeting link now, or null. */
  session: { title: string; startsAt: number; link: string | null };
}

export type RequestDetail = SessionRequestDetail | IntroRequestDetail | OfferRequestDetail | RescheduleRequestDetail;

/** One request with everything the detail page shows, or null when the id is unknown. */
export async function getRequest(id: string): Promise<RequestDetail | null> {
  if (!isUuid(id)) return null;
  const r = must("admin_get_request", await (await createClient()).rpc("admin_get_request", { p_id: id })) as DbDetail | null;
  return r ? toDetail(r) : null;
}

/** The answer of `admin_get_request`. `mentor`, `investor`, `session` are null when the kind has none. */
interface DbDetail {
  id: string;
  type: RequestKind;
  status: string;
  created_at: string;
  payload: Payload;
  reason: string | null;
  note: string | null;
  decided_at: string | null;
  startup: { id: string; name: string; category: string | null; stage: string | null; city: string | null; problem: string | null; solution: string | null; customer: string | null; traction: string | null };
  contact: { name: string | null; email: string | null; phone: string | null };
  mentor: { id: string; name: string; title: string; capacity: number; assigned: number } | null;
  investor: { id: string; name: string; firm: string; email: string; phone: string | null } | null;
  session: { title: string; starts_at: string; link: string | null } | null;
  first_session: boolean;
  assigned_mentor: boolean;
  meeting: { starts_at: string; minutes: number; link: string | null } | null;
}

function toDetail(r: DbDetail): RequestDetail {
  const base = {
    id: r.id,
    receivedAt: toMs(r.created_at),
    decision: r.decided_at
      ? {
          decidedAt: toMs(r.decided_at),
          reason: r.reason,
          note: r.note,
          meeting: r.meeting ? { startsAt: toMs(r.meeting.starts_at), durationMinutes: r.meeting.minutes, link: r.meeting.link } : null,
          assignedMentor: r.assigned_mentor,
        }
      : null,
  };
  const s = r.startup;
  const startup: StartupProfile = {
    id: s.id,
    name: s.name,
    summary: [categoryLabel(s.category), stageLabel(s.stage), s.city].filter(Boolean).join(" · "),
    tagline: null, // the registration form does not ask for one
    problem: s.problem,
    solution: s.solution,
    customers: s.customer,
    traction: s.traction,
  };
  const contact: PrimaryContact = { name: r.contact.name ?? "", email: r.contact.email ?? "", phone: r.contact.phone ? `+91 ${r.contact.phone}` : "" }; // stored without the fixed +91
  const status = r.status as RequestStatus;
  if (r.type === "investor_intro") {
    if (!r.investor) throw new Error("admin_get_request: intro without an investor");
    return { ...base, kind: r.type, status, investor: { ...r.investor, phone: r.investor.phone ?? "" }, note: introMessage(r.payload), startup };
  }
  // The table's own checks make sure the other three kinds always name a mentor.
  if (!r.mentor) throw new Error("admin_get_request: request without a mentor");
  const mentor: MentorSummary = { id: r.mentor.id, name: r.mentor.name, title: r.mentor.title, capacity: { assigned: r.mentor.assigned, max: r.mentor.capacity } };
  if (r.type === "session") {
    return { ...base, kind: r.type, status, startup, contact, agenda: r.payload.agenda ?? "", focusAreas: r.payload.focus ?? [], mentor, firstSession: r.first_session };
  }
  if (r.type === "offer_to_mentor") {
    return { ...base, kind: r.type, status: r.status as OfferStatus, mentor, note: r.payload.note ?? "", focusAreas: r.payload.focus ?? [], startup };
  }
  if (!r.session) throw new Error("admin_get_request: change request without a session");
  return {
    ...base, kind: r.type, status, startup, contact, mentor,
    change: changeOf(r.payload),
    askReason: r.payload.reason ?? "",
    askNote: r.payload.note ?? "",
    session: { title: r.session.title, startsAt: toMs(r.session.starts_at), link: r.session.link },
  };
}

// ---------------------------------------------------------------------------
// Decisions (SA-03, SA-04) — called only from `app/(panel)/requests/actions.ts`
// ---------------------------------------------------------------------------

/**
 * Result code of a decision function. Anything else (network, SQL) is thrown and turned
 * into the generic message by `safeAction`.
 *   ok               saved, notifications queued, audit row written
 *   not_found        no such request (or not visible to this role)
 *   already_decided  someone else decided it first (status is no longer pending)
 *   mentor_full      the atomic capacity check failed
 *   time_in_past     the start time is not in the future (database clock)
 *   not_scheduled    a link was sent for a request that has no upcoming meeting
 *   not_active       the mentor, startup or investor is no longer active, so nothing can be booked
 *   session_started  the session to move or cancel has already started (or was cancelled)
 */
export type DecisionOutcome =
  | "ok" | "not_found" | "already_decided" | "mentor_full" | "time_in_past" | "not_scheduled" | "not_active" | "session_started";

/** What a decision function returns: the outcome and, when saved, who was told what. */
interface Decision {
  outcome: DecisionOutcome;
  notices?: { email: string; name: string; title: string; body: string; href: string | null }[];
}

/** Runs a decision function, then emails the same words as the bell notifications (after the answer is sent). */
async function decide(fn: string, args: Record<string, unknown>): Promise<DecisionOutcome> {
  // Read the setting first: if it is missing, stop before anything is saved.
  const portal = requiredSetting("PORTAL_SITE_URL");
  const result = must(fn, await (await createClient()).rpc(fn, args)) as Decision;
  const notices = result.notices ?? [];
  if (notices.length > 0) {
    after(() => Promise.all(notices.map((n) =>
      sendMail({
        template: "request_decision",
        to: n.email,
        subject: n.title,
        lines: [`Hello ${n.name},`, n.body],
        // No page to open = no button (investors have no portal yet).
        button: n.href ? { label: "Open AECO Collective", href: `${portal}${n.href}` } : undefined,
      }),
    )));
  }
  return result.outcome;
}

/** Accept. `meeting` is required for sessions, intros and reschedules; null for offers and cancels. */
export async function acceptRequest(id: string, meeting: ScheduledMeeting | null): Promise<DecisionOutcome> {
  return decide("admin_accept_request", {
    p_id: id,
    p_starts_at: meeting ? new Date(meeting.startsAt).toISOString() : null,
    p_minutes: meeting?.durationMinutes ?? null,
    p_link: meeting?.link ?? null,
  });
}

/** Reject (offers: "Not this time"). The sender sees the reason and note. */
export async function rejectRequest(id: string, reason: string, note: string | null): Promise<DecisionOutcome> {
  return decide("admin_reject_request", { p_id: id, p_reason: reason, p_note: note });
}

/** Add or change the meeting link of the session or investor meeting an accepted request scheduled. */
export async function setMeetingLink(id: string, link: string): Promise<DecisionOutcome> {
  return decide("admin_set_session_link", { p_id: id, p_link: link });
}
