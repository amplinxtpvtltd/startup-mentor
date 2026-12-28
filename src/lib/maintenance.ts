/**
 * The maintenance window shown on the "We're making improvements" page.
 * The end of the window is set by the team in the server setting `MAINTENANCE_BACK_AT`
 * (a date and time such as `2026-12-30T20:30:00+05:30`). It is not a secret.
 */
const IST = "Asia/Kolkata";

const dayKey = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: IST });

/** "8:30 PM IST", with " tomorrow" when the time falls on the next day (IST). */
export function formatBackBy(backAt: number, now: number): string {
  const time = new Date(backAt).toLocaleTimeString("en-US", { timeZone: IST, hour: "numeric", minute: "2-digit" });
  return `${time} IST${dayKey(backAt) !== dayKey(now) ? " tomorrow" : ""}`;
}

/**
 * The "back by" text from the server setting, or `null` when no time is set (or it is not a valid date
 * in the future). The page then says "back soon" instead of showing a wrong time.
 */
export function getBackByText(now: number = Date.now()): string | null {
  const raw = process.env.MAINTENANCE_BACK_AT;
  if (!raw) return null;
  const backAt = Date.parse(raw);
  if (Number.isNaN(backAt) || backAt <= now) return null;
  return formatBackBy(backAt, now);
}
