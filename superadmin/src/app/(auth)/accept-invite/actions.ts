"use server";

/**
 * Server action of the Accept invitation page (SA-10, Superadmin PRD §2.2).
 *
 * The password is checked again here with the shared rules (the browser check is only
 * feedback), then sent with the one-time invitation token to the backend (Edge Function
 * `admin-accept-invite`), which checks the token (48 h, one use), applies the password
 * policy, activates the account with its role, marks the invitation used and writes the
 * audit row. Then the login page opens (prototype behaviour): login = password + emailed code.
 * Passwords and tokens are never logged.
 */
import { redirect } from "next/navigation";
import { acceptInvitation } from "@/lib/auth/api";
import { safeAction, type ActionResult } from "@/lib/backend";
import { authRoutes } from "@/lib/routes";
import { checkNewPassword, hasErrors, isPlausibleToken } from "@/components/auth/newPassword";

export async function acceptInviteAction(input: { token: string; password: string; confirm: string }): Promise<ActionResult<void>> {
  const token = input?.token;
  const password = typeof input?.password === "string" ? input.password : "";
  const confirm = typeof input?.confirm === "string" ? input.confirm : "";

  if (!isPlausibleToken(token)) {
    return { ok: false, message: "This invitation link is not valid. Ask a Super Admin to send you a new invitation." };
  }

  // Same rules and words as the form: not empty, strong (8+, uppercase, number, symbol, max 128), both match.
  const errors = checkNewPassword(password, confirm, "Enter a password.");
  if (hasErrors(errors)) return { ok: false, message: "Check the highlighted fields.", fieldErrors: { ...errors } };

  // The invitation may have run out (or been used) since the page opened: say so plainly.
  // Any other backend failure (or "not connected yet") → generic message.
  const result = await safeAction("acceptInvitation", () => acceptInvitation(token, password));
  if (!result.ok) return result;
  if (result.data.kind !== "done") {
    return { ok: false, message: "This invitation link has expired or was already used. Ask a Super Admin to send you a new invitation." };
  }

  // Account ready: open the login page. `redirect` works by throwing, so it stays outside safeAction.
  redirect(authRoutes.login);
}
