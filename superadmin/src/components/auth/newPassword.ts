/**
 * Rules for choosing a new password (reset link and invitation; Superadmin PRD §2.2).
 * Pure functions with no browser or server APIs, so the form (fast feedback) and the
 * server action (the real check) use exactly the same rules and wording.
 * The backend (Supabase Auth password policy) checks the password a third time.
 */
import { isStrongPassword } from "@/lib/validation";

/** Messages under the two password fields, keyed by field name. */
export interface NewPasswordErrors {
  password?: string;
  confirm?: string;
}

/** Shown when the password misses one of the four rules (same rules as the strength meter). */
export const WEAK_PASSWORD_MESSAGE = "Use at least 8 characters with 1 uppercase letter, 1 number and 1 symbol.";

/**
 * Checks a new password and its confirmation.
 *  - empty            → `emptyMessage` (wording differs per screen, as in the prototype)
 *  - not strong       → 8+ characters, an uppercase letter, a number, a symbol, at most 128
 *  - confirm differs  → "The passwords do not match."
 * Returns an empty object when everything is fine.
 */
export function checkNewPassword(password: string, confirm: string, emptyMessage: string): NewPasswordErrors {
  const errors: NewPasswordErrors = {};
  if (password === "") errors.password = emptyMessage;
  else if (!isStrongPassword(password)) errors.password = WEAK_PASSWORD_MESSAGE;
  // Only compare once a password was typed (prototype: mismatch is checked when the first field is not empty).
  if (password !== "" && password !== confirm) errors.confirm = "The passwords do not match.";
  return errors;
}

/** True when there is at least one message. */
export function hasErrors(errors: NewPasswordErrors): boolean {
  return Boolean(errors.password || errors.confirm);
}

/**
 * Rough shape check of an emailed link token before it is sent to the backend:
 * 16 to 512 characters from the URL-safe / base64 set (letters, digits, . _ ~ - + / =).
 * It only stops junk early; the backend decides if the token is real, unused and not expired.
 * Assumption: the backend's tokens fit this shape (confirm when the Edge Function is written).
 */
export function isPlausibleToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._~+/=-]{16,512}$/.test(value);
}
