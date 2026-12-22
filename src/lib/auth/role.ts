/**
 * Roles that use this app.
 *
 * Startup and Mentor share one app and one login page. A switch on the login
 * and signup pages chooses which form to show (Startup PRD decision #14,
 * Mentor PRD decision #9).
 *
 * IMPORTANT: the switch value is only a *hint* for the screen. The real role of
 * an account is stored on the server (`profiles.role`) and arrives in the
 * user's token. The server checks it after the password is verified.
 */
export const ROLES = ["startup", "mentor"] as const;
export type Role = (typeof ROLES)[number];

/** The switch starts on Startup when the page address has no `?role=`. */
export const DEFAULT_ROLE: Role = "startup";

/** Words shown to people for each role. */
export const ROLE_LABEL: Record<Role, string> = {
  startup: "Startup",
  mentor: "Mentor",
};

/** True when `value` is exactly one of our roles (type guard for unknown input). */
export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/**
 * Turns the `?role=` value from a page address into a safe Role.
 * Anything missing or unknown falls back to the default, so a hand-edited
 * address can never break the page.
 */
export function parseRole(value: string | string[] | undefined): Role {
  const first = Array.isArray(value) ? value[0] : value;
  return isRole(first) ? first : DEFAULT_ROLE;
}
