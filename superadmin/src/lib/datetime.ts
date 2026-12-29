/**
 * Date and time helpers. All times are shown in Indian Standard Time (IST,
 * UTC+5:30), because every session, round and boot camp runs on IST
 * (Startup PRD §3, Mentor PRD §3, Superadmin PRD §8). Times travel between browser and server as
 * plain millisecond numbers (UTC), and only the display is converted to IST.
 */

export const MINUTE = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

/** IST is 5 hours 30 minutes ahead of UTC. */
export const IST_OFFSET = 330 * MINUTE;
const IST = "Asia/Kolkata";

/**
 * The moment at `hh:mm` IST, `days` IST calendar days after the day that contains `now`.
 * Example: istAt(1, 0, 0) = midnight IST at the start of tomorrow.
 * Used below to find IST day boundaries (daysUntilIst, isTodayIst). Internal to this file.
 */
function istAt(days: number, hh: number, mm: number, now: number = Date.now()): number {
  const shifted = new Date(now + IST_OFFSET); // shift so the UTC getters read IST wall-clock values
  return Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() + days, hh, mm) - IST_OFFSET;
}

/** "Mon, 21 Dec" */
export function formatDayShort(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: IST }).format(ms);
}

/** "Mon, 21 Dec 2026" */
export function formatDayDate(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: IST }).format(ms);
}

/** "Dec" (month name, 3 letters) */
export function formatMonthShort(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: IST }).format(ms);
}

/** "Mon" (weekday, 3 letters) */
export function formatWeekdayShort(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: IST }).format(ms);
}

/** "21" (day of the month, no leading zero) */
export function formatDayOfMonth(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", timeZone: IST }).format(ms);
}

/** "21 Dec" */
export function formatDayMonth(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: IST }).format(ms);
}

/** "21 Dec 2026" */
export function formatDate(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: IST }).format(ms);
}

/** "5:30 PM" (IST) */
export function formatTime(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: IST })
    .format(ms)
    .toUpperCase();
}

/** "Mon, 21 Dec · 5:30 PM IST" */
export function formatDateTime(ms: number): string {
  return `${formatDayShort(ms)} · ${formatTime(ms)} IST`;
}

/**
 * "5 min ago", "2 hours ago", "1 day ago" (same wording as the prototype's bell).
 * `now` is a parameter so the server and the browser print the same text when the
 * page passes one shared "now" (no Date.now() while React draws).
 */
export function timeAgo(ms: number, now: number = Date.now()): string {
  const minutes = Math.max(1, Math.round((now - ms) / MINUTE));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

/**
 * How many IST calendar days from `now` until `ms` (0 = today, 1 = tomorrow).
 * It counts days on the calendar, not 24-hour blocks: 9 AM today to 11 AM
 * three days later is 3, not 4.
 */
export function daysUntilIst(ms: number, now: number): number {
  return Math.round((istAt(0, 0, 0, ms) - istAt(0, 0, 0, now)) / DAY);
}

/** True when `ms` falls on today's IST calendar day. */
export function isTodayIst(ms: number, now: number = Date.now()): boolean {
  return istAt(0, 0, 0, now) <= ms && ms < istAt(1, 0, 0, now);
}

/**
 * The current time in milliseconds. Use this inside event handlers ("saved at", "rated at") instead of
 * calling `Date.now()` in the component, which the React lint rules read as "impure while drawing".
 */
export const currentTime = (): number => Date.now();
