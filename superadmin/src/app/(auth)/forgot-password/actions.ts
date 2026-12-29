"use server";

/**
 * Server action of the Forgot password page (SA-09, Superadmin PRD §2.2).
 *
 * The backend emails a one-time reset link (48 h, only a hash stored) when the email
 * belongs to a team account, and does nothing otherwise. Either way the answer here is
 * the same "Check your email", so nobody can learn which emails have an account.
 * Rate limiting and the audit row are done by the backend (Edge Function `admin-password-reset`).
 */
import { requestPasswordReset } from "@/lib/auth/api";
import { safeAction, type ActionResult } from "@/lib/backend";
import { isValidEmail } from "@/lib/validation";

export async function requestResetAction(input: { email: string }): Promise<ActionResult<{ email: string }>> {
  const email = typeof input?.email === "string" ? input.email.trim() : "";

  // Same rule as the browser: a valid email of at most 254 characters.
  if (!isValidEmail(email)) {
    return { ok: false, message: "Enter a valid email address.", fieldErrors: { email: "Enter a valid email address." } };
  }

  // Only a real failure (backend down / not connected) is reported, with the generic message.
  const result = await safeAction("requestPasswordReset", () => requestPasswordReset(email));
  return result.ok ? { ok: true, data: { email } } : result;
}
