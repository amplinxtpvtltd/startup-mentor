/**
 * Makes a "send me back to…" address safe to follow (open-redirect protection).
 *
 * The login page keeps `?next=/requests/abc?tab=intros` so the team member lands where
 * they were going after signing in. An address typed into a link could point to another
 * site, so only a plain path inside this panel is accepted:
 *  - it starts with a single "/" (not "//", not "http:", no backslash, no "..");
 *  - its first part is one of the panel sections (dashboard, users, requests…);
 *  - only plain path / query characters.
 * Anything else returns null and the caller uses its default (/dashboard).
 * Sign-in and system pages (login, no-access, offline…) are not panel sections, so they
 * are refused too, which stops redirect loops.
 */
const PANEL_SECTIONS = [
  "dashboard",
  "users",
  "mentors",
  "requests",
  "cohorts",
  "applications",
  "monitoring",
  "boot-camp",
  "investor-connect",
  "sops",
  "support",
  "reports-settings",
];

const SECTION_PATTERN = new RegExp(`^/(${PANEL_SECTIONS.join("|")})(/[a-z0-9\\-._~%]*)*(\\?[a-z0-9\\-._~%=&+]*)?$`, "i");

export function safeInternalPath(value: string | null | undefined): string | null {
  if (typeof value !== "string" || value.length > 300) return null;
  if (value.includes("//") || value.includes("\\") || value.includes("..")) return null;
  return SECTION_PATTERN.test(value) ? value : null;
}
