/**
 * Makes a "send me back to…" address safe to follow.
 *
 * Pages such as "Something went wrong" or "You are offline" take `?from=/mentor/sessions?tab=past` so the person can
 * return to where they were. An address typed into a link could point to another site, so only a plain path
 * inside this portal is accepted (open-redirect protection):
 *  - it starts with a single "/" (not "//", not "http:", no backslash),
 *  - it is under /mentor/ or /startup/,
 *  - it is not one of the system pages (login, error, offline…), which would loop.
 * Anything else returns null and the caller uses its default.
 */
const SYSTEM_PAGES = /^\/(login|verify-login|session-expired|maintenance|invite-|accept-invite|mentor\/(offline|something-went-wrong)|startup\/something-went-wrong)/i;

export function safeInternalPath(value: string | null | undefined): string | null {
  if (typeof value !== "string" || value.length > 300) return null;
  if (!/^\/(mentor|startup)\/[a-z0-9\-/._?=&%#]*$/i.test(value)) return null; // one "/" first, then only plain path characters
  if (value.includes("//") || value.includes("\\") || value.includes("..")) return null;
  return SYSTEM_PAGES.test(value) ? null : value;
}
