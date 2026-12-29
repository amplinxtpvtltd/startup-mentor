"use server";

/**
 * Server actions of the login-code page, step 2 of 2 (SA-08, Superadmin PRD §2.2).
 *
 * The challenge id is read from the httpOnly cookie set by step 1, never from the browser's
 * request body, so a page script cannot point the code at another login.
 * Rules enforced by the server (seam): code valid 10 minutes, one use, stored as a hash;
 * wrong codes count toward the 5-attempt / 5-minute lock; resend only after 30 seconds.
 * The session cookie is set by the backend (`verifyLoginOtp`) only after the right code.
 * Codes are never logged.
 */
import { redirect } from "next/navigation";
import { resendLoginOtp, verifyLoginOtp, type CodeStepResult } from "@/lib/auth/api";
import { GENERIC_ERROR } from "@/lib/backend";
import { authRoutes } from "@/lib/routes";
import { OTP_LENGTH } from "@/lib/validation";
import { afterLoginPath, clearChallenge, readChallenge, safeNext, withNext } from "../challenge";

/** What the code form shows when the person stays on the page. */
export type VerifyActionResult =
  | { kind: "wrong"; attemptsLeft: number } //            code not correct
  | { kind: "expired" } //                                code too old: send a new one
  | { kind: "locked"; retryAfterSeconds: number } //      too many failed attempts
  | { kind: "error"; message: string };

/** Exactly six digits, nothing else. */
const CODE_PATTERN = new RegExp(`^\\d{${OTP_LENGTH}}$`);

export async function verifyCodeAction(input: { code: string; next: string | null; remember: boolean }): Promise<VerifyActionResult> {
  const code = typeof input?.code === "string" ? input.code : "";
  const next = safeNext(input?.next ?? undefined);

  // Same rule as the browser: all six digits.
  if (!CODE_PATTERN.test(code)) return { kind: "error", message: "Enter all 6 digits." };

  // No challenge cookie (expired after 10 minutes, or never logged in): start again at the login page.
  const challenge = await readChallenge();
  if (!challenge) redirect(withNext(authRoutes.login, next));

  let result: CodeStepResult;
  try {
    result = await verifyLoginOtp(challenge.challengeId, code, input.remember === true);
  } catch (error) {
    console.error("[auth] verifyLoginOtp failed:", error instanceof Error ? error.message : "unknown error");
    return { kind: "error", message: GENERIC_ERROR };
  }

  if (result.kind === "invalid") return { kind: "wrong", attemptsLeft: result.attemptsLeft };
  if (result.kind === "expired") return { kind: "expired" };
  if (result.kind === "locked") {
    // This login attempt is over: forget the challenge. The person logs in again after the wait.
    await clearChallenge();
    return { kind: "locked", retryAfterSeconds: result.retryAfterSeconds };
  }

  // Signed in (the backend has set the session cookie). Drop the challenge and open the
  // page the person was going to, if it is safe, else the Dashboard.
  await clearChallenge();
  redirect(afterLoginPath(next));
}

/** Result of "Resend code". */
export type ResendActionResult = { ok: true } | { ok: false; message: string };

export async function resendCodeAction(input: { next: string | null }): Promise<ResendActionResult> {
  const next = safeNext(input?.next ?? undefined);
  const challenge = await readChallenge();
  // The challenge is gone (10 minutes passed): a new code needs a new login.
  if (!challenge) redirect(withNext(authRoutes.login, next));

  try {
    // The server enforces the 30-second wait and its own resend limit.
    await resendLoginOtp(challenge.challengeId);
    return { ok: true };
  } catch (error) {
    console.error("[auth] resendLoginOtp failed:", error instanceof Error ? error.message : "unknown error");
    return { ok: false, message: GENERIC_ERROR };
  }
}
