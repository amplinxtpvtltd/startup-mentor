/**
 * Requests: shared rules used by BOTH the browser (fast feedback) and the server actions
 * (the real check). No server-only code here, so client components can import it.
 *
 * Covers: inbox tabs and their hint lines (PRD SA-01), status filter options, reject
 * reasons per request kind (SA-04), schedule checks (SA-03, PRD §8: future date and time,
 * optional https link), the reject note rule ("Other" needs a note), and small helpers
 * (address building, "2 days ago", IST date inputs).
 */
import { DAY, IST_OFFSET } from "@/lib/datetime";
import type { RequestKind, RequestQuery, RequestTab, SessionChange } from "@/lib/requests";
import { adminRoutes } from "@/lib/routes";
import { safeHttpsUrl } from "@/lib/safeUrl";
import { OFFER_STATUS, REQUEST_STATUS } from "@/lib/status";

// ---------------------------------------------------------------------------
// Tabs (one per request kind; the prototype's hash ids become `?tab=`)
// ---------------------------------------------------------------------------

export interface TabDef {
  id: RequestTab;
  kind: RequestKind;
  label: string;
  /** One line under the tabs saying what the tab is for (added 11 Dec 2026). */
  hint: string;
}

export const REQUEST_TABS: readonly TabDef[] = [
  {
    id: "sessions",
    kind: "session",
    label: "Startup → Mentor",
    hint: "Startups asking for a session with a mentor. You set the date and time. A first session also assigns the mentor.",
  },
  { id: "intros", kind: "investor_intro", label: "Investor → Startup", hint: "Investors asking to meet a startup. Accept to schedule the meeting." },
  { id: "offers", kind: "offer_to_mentor", label: "Mentor → Startup", hint: "Mentors offering to mentor a startup. The startup never sees these." },
  { id: "reschedule", kind: "reschedule_cancel", label: "Change or cancel", hint: "Requests to change the time of a session or to cancel it." },
];

/** Reads `?tab=`; unknown or missing → Startup → Mentor (as the prototype). */
export function parseTab(value: unknown): RequestTab {
  return REQUEST_TABS.find((t) => t.id === value)?.id ?? "sessions";
}

/** Status filter options for a tab: offers have their own statuses (PRD §7). */
export function statusOptionsFor(tab: RequestTab): { value: string; label: string }[] {
  const map = tab === "offers" ? OFFER_STATUS : REQUEST_STATUS;
  return Object.entries(map).map(([value, entry]) => ({ value, label: entry.label }));
}

/** Date filter: received in the last N days. */
export const DATE_OPTIONS = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
] as const;

/** Rows per page in the inbox (the database applies it). */
export const REQUESTS_PAGE_SIZE = 25;

/** Longest search text accepted (browser `maxLength`; the page trims it again). */
export const SEARCH_MAX = 80;

/** Words for "Reschedule" / "Cancel" in the Change or cancel tab. */
export const CHANGE_LABEL: Record<SessionChange, string> = { reschedule: "Reschedule", cancel: "Cancel" };

/**
 * Builds the inbox address for a query: `/requests?tab=…&status=…`. Defaults are left
 * out so the address stays short. Base path comes from `adminRoutes` (never typed by hand).
 */
export function requestsHref(query: Partial<RequestQuery> & { tab: RequestTab }): string {
  const params = new URLSearchParams();
  params.set("tab", query.tab);
  if (query.status) params.set("status", query.status);
  if (query.days) params.set("days", String(query.days));
  if (query.startupId) params.set("startup", query.startupId);
  if (query.mentorId) params.set("mentor", query.mentorId);
  if (query.investorId) params.set("investor", query.investorId);
  if (query.q) params.set("q", query.q);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  return `${adminRoutes.requests()}?${params.toString()}`;
}

// ---------------------------------------------------------------------------
// Small display helpers
// ---------------------------------------------------------------------------

/** Request age in whole days: "Today", "1 day ago", "6 days ago" (prototype wording). */
export function receivedAgo(at: number, now: number): string {
  const days = Math.max(0, Math.round((now - at) / DAY));
  return days === 0 ? "Today" : days === 1 ? "1 day ago" : `${days} days ago`;
}

/** "2 of 5 startups" */
export function capacityText(assigned: number, max: number): string {
  return `${assigned} of ${max} startups`;
}

// ---------------------------------------------------------------------------
// Reject (SA-04): reasons per kind; "Other" needs a note
// ---------------------------------------------------------------------------

export const REJECT_REASONS: Record<RequestKind, readonly string[]> = {
  session: ["Mentor not available", "Mentor at capacity", "Not a fit for this mentor", "Request is incomplete", "Other"],
  investor_intro: ["Not a fit for this startup", "Startup is not raising now", "Request is incomplete", "Other"],
  offer_to_mentor: ["Not a fit for this startup", "Mentor at capacity", "Another mentor is assigned", "Other"],
  reschedule_cancel: ["Mentor not available", "Too close to the session", "Other"],
};

export const OTHER_REASON = "Other";
export const MENTOR_FULL_REASON = "Mentor at capacity";
export const NOTE_MAX = 500;

// A type alias (not an interface) so it can be passed where a field → message map is expected.
export type RejectErrors = {
  reason?: string;
  note?: string;
};

/** Checks a reject form. Returns no keys when it is fine. Used in the pop-up AND the server action. */
export function checkReject(kind: RequestKind, reason: string, note: string): RejectErrors {
  const errors: RejectErrors = {};
  if (!REJECT_REASONS[kind].includes(reason)) errors.reason = "Choose a reason.";
  const text = note.trim();
  if (text.length > NOTE_MAX) errors.note = `Keep the note to ${NOTE_MAX} characters or fewer.`;
  else if (reason === OTHER_REASON && text === "") errors.note = "Add a note when the reason is Other.";
  return errors;
}

// ---------------------------------------------------------------------------
// Schedule (SA-03): date + time (IST), duration, optional https link
// ---------------------------------------------------------------------------

/** Durations offered (minutes). Intros default to 60, everything else to 45 (prototype). */
export const DURATIONS = [30, 45, 60] as const;
export const LINK_MAX = 300;
/** Furthest a meeting can be booked ahead (sanity bound against typos such as year 2206). */
const MAX_AHEAD_MS = 366 * DAY;

export function defaultDuration(kind: RequestKind): number {
  return kind === "investor_intro" ? 60 : 45;
}

/** Kinds whose Accept opens the schedule pop-up (a cancel request is accepted directly). */
export function needsSchedule(kind: RequestKind, change: SessionChange | null): boolean {
  if (kind === "offer_to_mentor") return false;
  if (kind === "reschedule_cancel") return change === "reschedule";
  return true;
}

/**
 * "2026-12-30" + "17:00" typed as IST → the moment in ms (UTC), or null when either is
 * not a real date / time (also catches 31 Feb).
 */
export function istInputToMs(date: string, time: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [year, month, day, hour, minute] = [Number(d[1]), Number(d[2]), Number(d[3]), Number(t[1]), Number(t[2])];
  if (hour > 23 || minute > 59) return null;
  const utc = Date.UTC(year, month - 1, day, hour, minute);
  const back = new Date(utc);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day) return null;
  return utc - IST_OFFSET;
}

/** The IST calendar date of a moment as "YYYY-MM-DD" (for the date input's `min`). */
export function istDateInput(ms: number): string {
  return new Date(ms + IST_OFFSET).toISOString().slice(0, 10);
}

export interface ScheduleInput {
  date: string;
  time: string;
  duration: number;
  link: string;
}

export type ScheduleErrors = {
  when?: string;
  duration?: string;
  link?: string;
};

/**
 * Checks a schedule form against `now`. Returns the errors and, when there are none,
 * the clean value to save. Same function in the pop-up and in the server action.
 */
export function checkSchedule(
  input: ScheduleInput,
  now: number,
): { errors: ScheduleErrors; value: { startsAt: number; durationMinutes: number; link: string | null } | null } {
  const errors: ScheduleErrors = {};
  const startsAt = istInputToMs(input.date, input.time);
  if (startsAt === null || startsAt <= now) errors.when = "Choose a date and time in the future.";
  else if (startsAt - now > MAX_AHEAD_MS) errors.when = "Choose a date within the next 12 months.";

  if (!(DURATIONS as readonly number[]).includes(input.duration)) errors.duration = "Choose a duration.";

  // Link is optional (PRD §3, decided 9 Dec 2026); when given it must be https://.
  const text = input.link.trim();
  const link = text === "" ? null : safeHttpsUrl(text);
  if (text.length > LINK_MAX || (text !== "" && link === null)) errors.link = "Enter a link that starts with https://";

  const ok = Object.keys(errors).length === 0 && startsAt !== null;
  return { errors, value: ok ? { startsAt, durationMinutes: input.duration, link } : null };
}

/** Checks a meeting link added later (required here, since adding it is the whole point). */
export function checkLink(value: string): { error: string | null; link: string | null } {
  const text = value.trim();
  const link = safeHttpsUrl(text);
  if (text === "" || text.length > LINK_MAX || link === null) return { error: "Enter a link that starts with https://", link: null };
  return { error: null, link };
}
