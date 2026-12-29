/**
 * Name of the httpOnly session cookie set after password + code (System Design §4).
 * Kept in its own tiny file so `src/proxy.ts` can import it without pulling in
 * server-page code. The proxy only checks that the cookie EXISTS; `requireSection()`
 * verifies it.
 */
export const SESSION_COOKIE = "aeco_admin_session";

/** True when a session cookie is present. A long session is split over `<name>.0`, `<name>.1`... */
export function hasSessionCookie(cookies: { name: string }[]): boolean {
  return cookies.some(({ name }) => name === SESSION_COOKIE || name.startsWith(`${SESSION_COOKIE}.`));
}
