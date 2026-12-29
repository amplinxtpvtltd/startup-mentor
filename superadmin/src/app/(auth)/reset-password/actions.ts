"use server";

/**
 * Server action of the Set a new password page (SA-09, Superadmin PRD §2.2).
 *
 * The new password is checked again here with the shared rules (the browser check is only
 * feedback), then sent with the one-time token to the backend, which checks the token
 * (48 h, one use, only a hash stored), applies the password policy, ends other sessions
 * and writes the audit row. Passwords and tokens are never logged.
 */
import { resetPassword } from "@/lib/auth/api";
import { safeAction, type ActionResult } from "@/lib/backend";
import { checkNewPassword, hasErrors, isPlausibleToken } from "@/components/auth/newPassword";

/** Same text as the link-expired card, for a token that is plainly not valid. */
const BAD_LINK = "This reset link is not valid. Ask for a new link.";

export async function resetPasswordAction(input: { token: string; password: string; confirm: string }): Promise<ActionResult<void>> {
  const token = input?.token;
  const password = typeof input?.password === "string" ? input.password : "";
  const confirm = typeof input?.confirm === "string" ? input.confirm : "";

  if (!isPlausibleToken(token)) return { ok: false, message: BAD_LINK };

  // Same rules and words as the form: not empty, strong (8+, uppercase, number, symbol, max 128), both match.
  const errors = checkNewPassword(password, confirm, "Enter a new password.");
  if (hasErrors(errors)) return { ok: false, message: "Check the highlighted fields.", fieldErrors: { ...errors } };

  // The link may have run out (or been used) since the page opened: say so plainly.
  // Any other backend failure (or "not connected yet") → generic message.
  const result = await safeAction("resetPassword", () => resetPassword(token, password));
  if (!result.ok) return result;
  if (result.data.kind !== "done") return { ok: false, message: BAD_LINK };
  return { ok: true, data: undefined };
}
