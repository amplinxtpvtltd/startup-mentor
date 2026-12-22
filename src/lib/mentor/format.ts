/**
 * Date and time texts of the Mentor pages. Every session is shown in Indian Standard Time (IST),
 * whatever the mentor's own time zone is (Mentor PRD M-19).
 */
import { DAY } from "@/lib/datetime";

const TZ = "Asia/Kolkata";

/** "8 Dec 2026" */
export const formatDateGb = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });

/** "10:30 AM" */
export const formatClock = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

/** "Thursday 17 Dec" (greeting row) */
export const formatTodayLong = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "short" });

/** "2026-12-08": the IST calendar day, to tell today from tomorrow. */
const dayKey = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ });

/** "Today, 10:30 AM IST", "Tomorrow, 10:30 AM IST" or "Tue 8 Dec, 10:30 AM IST". */
export function formatWhen(ms: number, now: number): string {
  const key = dayKey(ms);
  const day = key === dayKey(now) ? "Today" : key === dayKey(now + DAY) ? "Tomorrow" : new Date(ms).toLocaleDateString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
  return `${day}, ${formatClock(ms)} IST`;
}

/** "Tue 8 Dec" (weekday, day, month) */
export const formatDayGb = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });

/** "Today", "Tomorrow", "Yesterday", "In 3 days" (up to 6 days), else an empty text. Counted in IST calendar days. */
export function relativeDay(ms: number, now: number): string {
  const days = Math.round((Date.parse(dayKey(ms)) - Date.parse(dayKey(now))) / DAY);
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday" : days > 1 && days < 7 ? `In ${days} days` : "";
}

/** "8 Dec" (day and month) */
export const formatShortGb = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric", month: "short" });

/** "12 min ago" / "5 h ago" today; "Yesterday, 4:30 PM" / "3 Dec, 11:00 AM" earlier (Notifications page). */
export function formatNotificationTime(ms: number, now: number): string {
  const key = dayKey(ms);
  if (key === dayKey(now)) {
    const minutes = Math.round((now - ms) / 60_000);
    return minutes < 60 ? `${Math.max(1, minutes)} min ago` : `${Math.round(minutes / 60)} h ago`;
  }
  if (key === dayKey(now - DAY)) return `Yesterday, ${formatClock(ms)}`;
  return `${formatShortGb(ms)}, ${formatClock(ms)}`;
}

/** True when two moments fall on the same IST calendar day. */
export const sameDayIst = (a: number, b: number) => dayKey(a) === dayKey(b);
