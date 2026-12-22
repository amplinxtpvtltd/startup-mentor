/**
 * The maintenance window shown on the "We're making improvements" page.
 * PRODUCTION: the end of the window comes from the server (a status flag in the database or the hosting provider).
 */
const IST = "Asia/Kolkata";
const HALF_HOUR = 30 * 60_000;

const dayKey = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: IST });

/** "8:30 PM IST", with " tomorrow" when the time falls on the next day (IST). */
export function formatBackBy(backAt: number, now: number): string {
  const time = new Date(backAt).toLocaleTimeString("en-US", { timeZone: IST, hour: "numeric", minute: "2-digit" });
  return `${time} IST${dayKey(backAt) !== dayKey(now) ? " tomorrow" : ""}`;
}

/** PROTOTYPE ONLY – remove before release: "back by" is about 2 hours from now, rounded up to the half hour, so the screen never looks stale. */
export function getBackByText(now: number = Date.now()): string {
  const backAt = Math.ceil((now + 2 * 3_600_000) / HALF_HOUR) * HALF_HOUR;
  return formatBackBy(backAt, now);
}
