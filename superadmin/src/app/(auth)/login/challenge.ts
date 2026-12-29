/**
 * Server-only helpers for the two-step login (Superadmin PRD §2.2, System Design §4).
 * Used by the login and login-code pages and their server actions; never import this
 * from a "use client" file (it reads and writes cookies with `next/headers`).
 *
 * Between the password step and the code step the server must remember WHICH login
 * challenge the code belongs to. It is kept in a short-lived cookie:
 *  - httpOnly: page scripts cannot read it (an injected script cannot steal it);
 *  - Secure in production: sent over HTTPS only;
 *  - SameSite=Strict: never sent from another site's page (no cross-site use);
 *  - path /login: only sent to the login pages (/login and /login/verify), nowhere else;
 *  - 10 minutes: the same life as the emailed code.
 * It holds only the server-issued challenge id and the masked email shown on screen,
 * never the password or the code. It is NOT the session: the real session cookie is set
 * by the backend (`verifyLoginOtp`) only after the right code. Someone who edits this
 * cookie only breaks their own attempt: the server checks the challenge id itself.
 */
import { cookies } from "next/headers";
import { adminRoutes, authRoutes } from "@/lib/routes";
import { safeInternalPath } from "@/lib/safePath";
import { secureCookies } from "@/lib/supabase/env";

/** Name of the login-challenge cookie. */
export const CHALLENGE_COOKIE = "aeco_admin_challenge";

/** Cookie path: covers /login and /login/verify only. */
const CHALLENGE_PATH = authRoutes.login;

/** 10 minutes, in seconds (the code is valid for 10 minutes). */
const CHALLENGE_MAX_AGE = 10 * 60;

/** What the cookie remembers between the two steps. */
export interface LoginChallenge {
  challengeId: string;
  /** e.g. "m***@example.com", shown on the code screen. Masked by the server. */
  maskedEmail: string;
}

/** Saves the challenge after a correct password (called from the password step's action). */
export async function saveChallenge(challenge: LoginChallenge): Promise<void> {
  // Base64url of a small JSON object: no characters that need escaping in a cookie.
  const value = Buffer.from(JSON.stringify(challenge), "utf8").toString("base64url");
  (await cookies()).set(CHALLENGE_COOKIE, value, {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: "strict",
    path: CHALLENGE_PATH,
    maxAge: CHALLENGE_MAX_AGE,
  });
}

/**
 * Reads the challenge. Returns null when the cookie is missing, expired or not in the
 * expected shape (the browser may send anything, so every field is checked).
 */
export async function readChallenge(): Promise<LoginChallenge | null> {
  const raw = (await cookies()).get(CHALLENGE_COOKIE)?.value;
  // A real value is small; refuse anything large before decoding it.
  if (!raw || raw.length > 1024) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    const { challengeId, maskedEmail } = parsed as Record<string, unknown>;
    if (typeof challengeId !== "string" || challengeId.length === 0 || challengeId.length > 200) return null;
    if (typeof maskedEmail !== "string" || maskedEmail.length > 254) return null;
    return { challengeId, maskedEmail };
  } catch {
    // Not base64 / not JSON: treat as no challenge (the person logs in again).
    return null;
  }
}

/** Removes the challenge (signed in, or the attempt is over). Same path as when it was set. */
export async function clearChallenge(): Promise<void> {
  (await cookies()).delete({ name: CHALLENGE_COOKIE, path: CHALLENGE_PATH });
}

/**
 * The "send me back to…" address kept through the login (`?next=`), only when it is a
 * safe address inside this app (open-redirect protection). Null = use the Dashboard.
 */
export function safeNext(value: string | string[] | undefined): string | null {
  return typeof value === "string" ? safeInternalPath(value) : null;
}

/** Where to go after a successful login: the safe `next` address, else the Dashboard. */
export function afterLoginPath(next: string | null | undefined): string {
  return safeInternalPath(next) ?? adminRoutes.dashboard;
}

/** Adds `?next=` to a login-flow address when there is a safe one to keep. */
export function withNext(path: string, next: string | null): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
