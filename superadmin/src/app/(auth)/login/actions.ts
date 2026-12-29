"use server";

/**
 * Server action of the login page, step 1 of 2 (SA-07, Superadmin PRD §2.2).
 * Email + password are checked by the backend seam; when they are right a 6-digit code
 * is emailed and the person is sent to the code screen (`/login/verify`).
 *
 * Security rules applied here:
 *  - Every input is checked again on the server (the browser check is only feedback).
 *  - The message for a wrong email OR password is the same, so nobody can learn which
 *    emails have an account.
 *  - Failed attempts and the 5-minute lock are counted by the server (per account and
 *    per IP); this action only passes on what the seam answers.
 *  - Passwords are never logged; a backend failure logs only a short reason.
 */
import { redirect } from "next/navigation";
import { signInWithPassword, type PasswordStepResult } from "@/lib/auth/api";
import { GENERIC_ERROR } from "@/lib/backend";
import { authRoutes } from "@/lib/routes";
import { isValidEmail } from "@/lib/validation";
import { afterLoginPath, safeNext, saveChallenge, withNext } from "./challenge";

/** What the login form needs to show when the person stays on the page. */
export type LoginActionResult =
  | { kind: "wrong" } //                                  email or password not correct
  | { kind: "locked"; retryAfterSeconds: number } //      too many failed attempts
  | { kind: "error"; message: string; fieldErrors?: { email?: string; password?: string } };

/** Longest password the server accepts (same limit as the password field). */
const MAX_PASSWORD_LENGTH = 128;

export async function signInAction(input: { email: string; password: string; next: string | null }): Promise<LoginActionResult> {
  // Read only the fields we expect, as strings (the browser can send anything).
  const email = typeof input?.email === "string" ? input.email.trim() : "";
  const password = typeof input?.password === "string" ? input.password : "";
  const next = safeNext(input?.next ?? undefined);

  // Same rules as the browser: a valid email and a non-empty password of at most 128 characters.
  const fieldErrors: { email?: string; password?: string } = {};
  if (!isValidEmail(email)) fieldErrors.email = "Enter a valid email address.";
  if (password.length === 0) fieldErrors.password = "Enter your password.";
  else if (password.length > MAX_PASSWORD_LENGTH) fieldErrors.password = "Email or password is not correct.";
  if (fieldErrors.email || fieldErrors.password) {
    return { kind: "error", message: "Check the highlighted fields.", fieldErrors };
  }

  // Ask the backend. Any failure (including "not connected yet") becomes the generic message.
  let result: PasswordStepResult;
  try {
    result = await signInWithPassword(email, password);
  } catch (error) {
    console.error("[auth] signInWithPassword failed:", error instanceof Error ? error.message : "unknown error");
    return { kind: "error", message: GENERIC_ERROR };
  }

  // Wrong email or password: one neutral answer. Attempts left are not shown (PRD: the alert appears only at the lock).
  if (result.kind === "invalid") return { kind: "wrong" };
  if (result.kind === "locked") return { kind: "locked", retryAfterSeconds: result.retryAfterSeconds };

  // Remembered device: already signed in, no code screen.
  if (result.kind === "signed_in") redirect(afterLoginPath(next));

  // Password right, code emailed: remember the challenge in the short-lived httpOnly cookie, then open the code screen.
  // `redirect` is called outside the try/catch on purpose: it works by throwing.
  await saveChallenge({ challengeId: result.challengeId, maskedEmail: result.maskedEmail });
  redirect(withNext(authRoutes.verifyLogin, next));
}
