/**
 * Input rules for the Applications screens (Superadmin PRD §8 Validation).
 *
 * Used twice: in the browser for quick feedback, and AGAIN in the server actions,
 * because anyone can skip the browser code. The database repeats the key checks
 * (constraints, database functions), so these are never the only guard.
 * Pure functions only (no browser or server APIs), so both sides can import them.
 */
import { DAY, IST_OFFSET } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import { isOptionalHttpsUrl } from "@/lib/safeUrl";
import { APPLICATIONS_TABS, DECISION_FILTERS, REVIEW_STATUS_ORDER, ROUND_DURATIONS, type ApplicationsTab, type DecisionFilter, type Outcome, type ReviewStatus, type RoundDuration } from "./types";

/** Longest reason or note (same as the prototype's maxlength). */
export const TEXT_MAX = 300;
/** Shortest reason. The database refuses anything shorter. */
export const REASON_MIN = 5;
/** Longest search text sent to the server. */
export const SEARCH_MAX = 100;
/** Largest template PDF accepted (System Design §8 allows 20 MB startup uploads; templates are smaller). */
export const TEMPLATE_MAX_BYTES = 10 * 1024 * 1024;

/** The sentence for each refusal of the database (`Outcome` in `types.ts`). */
export const OUTCOME_MESSAGE: Record<Exclude<Outcome, "ok">, string> = {
  not_found: "This record was not found. Go back to the list and try again.",
  wrong_status: "The status changed in the meantime, so this step is no longer possible.",
  already_decided: "This was already decided.",
  already_uploaded: "One of these documents is uploaded by now. Refresh the page and choose again.",
  in_past: "Choose a date and time in the future.",
  primary_first: "The startup must qualify in the Primary round first.",
  already_held: "The result of this round is already recorded, so its date cannot change.",
  not_scheduled: "This round is not scheduled, so there is no result to record.",
  rounds_open: "The startup must qualify in both rounds before the final decision.",
  documents_not_ready: "Both signed documents must be waiting for a check. Refresh the page to see where they are.",
  withdrawn: "The startup cancelled this change, so there is nothing to decide.",
};

/** Required reason (Reject, Not selected, document rejection): error text, or null when fine. */
export function reasonError(value: unknown, emptyMessage = "Add a reason."): string | null {
  if (typeof value !== "string" || value.trim() === "") return emptyMessage;
  if (value.trim().length < REASON_MIN) return `Write at least ${REASON_MIN} characters.`;
  if (value.trim().length > TEXT_MAX) return `Keep it under ${TEXT_MAX} characters.`;
  return null;
}

/** Optional note for the startup: error text, or null when fine (empty is fine). */
export function noteError(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return "Enter a valid note.";
  return value.trim().length > TEXT_MAX ? `Keep it under ${TEXT_MAX} characters.` : null;
}

/** Optional note of a Selected / Waitlisted decision: empty, or long enough for the database. */
export function decisionNoteError(value: unknown): string | null {
  if (typeof value === "string" && value.trim() !== "" && value.trim().length < REASON_MIN) return `Write at least ${REASON_MIN} characters, or leave it empty.`;
  return noteError(value);
}

/** Optional meeting link: must be a full https:// address when given (PRD §8). */
export function meetingLinkError(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 500 || !isOptionalHttpsUrl(value)) return "Enter a link that starts with https://";
  return null;
}

/** True for one of the offered round durations (30, 45, 60 minutes). */
export function isRoundDuration(value: unknown): value is RoundDuration {
  return typeof value === "number" && (ROUND_DURATIONS as readonly number[]).includes(value);
}

/**
 * "2026-12-28" + "15:00" (typed as IST) → the moment in ms (UTC). Null when either
 * part is missing or not a real date / time (e.g. 31 Feb).
 */
export function istDateTimeToMs(date: unknown, time: unknown): number | null {
  if (typeof date !== "string" || typeof time !== "string") return null;
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [year, month, day, hour, minute] = [d[1], d[2], d[3], t[1], t[2]].map(Number) as [number, number, number, number, number];
  if (hour > 23 || minute > 59) return null;
  const utc = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(utc);
  // Date.UTC rolls 31 Feb into March: refuse dates that changed.
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return utc - IST_OFFSET;
}

/** The IST calendar date of `ms` as "YYYY-MM-DD" (the `min` of a date box). */
export function toIstDateInput(ms: number): string {
  return new Date(ms + IST_OFFSET).toISOString().slice(0, 10);
}

/** The IST time of `ms` as "HH:MM" (the value of a time box). */
export function toIstTimeInput(ms: number): string {
  return new Date(ms + IST_OFFSET).toISOString().slice(11, 16);
}

/** Round date + time: error text, or null when it is a real moment in the future (PRD §8). */
export function roundWhenError(date: unknown, time: unknown, now: number): string | null {
  const at = istDateTimeToMs(date, time);
  if (at === null) return "Choose a date and time.";
  return at <= now ? "Choose a date and time in the future." : null;
}

/** "Can re-apply from" date (Not selected): error text, or null when it is a real date after today (IST). */
export function reapplyDateError(date: unknown, now: number): string | null {
  const startOfDay = istDateTimeToMs(date, "00:00");
  // The re-apply day must start after today: tomorrow or later.
  if (startOfDay === null || startOfDay <= now) return "Choose a date in the future.";
  // Keep it sensible: within 3 years.
  return startOfDay - now > 3 * 366 * DAY ? "Choose a date within the next 3 years." : null;
}

/* ------------------------------------------------------------------ address (search params) */

/** Reads `?tab=` safely; anything unknown opens the default tab. */
export function parseTab(value: unknown): ApplicationsTab {
  return typeof value === "string" && (APPLICATIONS_TABS as readonly string[]).includes(value) ? (value as ApplicationsTab) : "applications";
}

/** Reads `?page=` safely: a whole number from 1 to 10 000, else 1. */
export function parsePage(value: unknown): number {
  const n = typeof value === "string" ? Number(value) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}

/** Reads `?q=` safely: trimmed, at most SEARCH_MAX characters, undefined when empty. */
export function parseSearch(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().slice(0, SEARCH_MAX);
  return text === "" ? undefined : text;
}

/** Reads `?status=` safely (Applications tab). */
export function parseReviewStatus(value: unknown): ReviewStatus | undefined {
  return typeof value === "string" && (REVIEW_STATUS_ORDER as readonly string[]).includes(value) ? (value as ReviewStatus) : undefined;
}

/** Reads `?decision=` safely (Final decision tab). */
export function parseDecision(value: unknown): DecisionFilter | undefined {
  return typeof value === "string" && (DECISION_FILTERS as readonly string[]).includes(value) ? (value as DecisionFilter) : undefined;
}

/** Reads `?domain=` safely: free text from the domain list, at most 80 characters. */
export function parseDomain(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" && value.length <= 80 ? value.trim() : undefined;
}

/** Reads `?cohort=` safely: a plain id or undefined. */
export function parseCohort(value: unknown): string | undefined {
  return isRecordId(value) ? value : undefined;
}
