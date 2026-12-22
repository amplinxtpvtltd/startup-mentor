/**
 * PROTOTYPE ONLY – remove before release
 *
 * A pretend backend so the auth screens behave like the real thing during
 * design reviews: wrong password, lock after 5 tries, login code for unusual
 * logins, wrong-role message, wrong one-time codes.
 *
 * It keeps its counters in browser memory, so a page refresh resets them.
 * The real rules (5 attempts, 15 minute lock, "new device" check) must run on
 * the server, never in the browser (PRD S-04, System Design §4).
 */
import type { Role } from "@/lib/auth/role";
import type {
  EmailSignupInput,
  LoginResult,
  OtpKind,
  OtpResult,
  SignupResult,
} from "@/lib/auth/types";
import { OTP_MAX_ATTEMPTS } from "@/lib/validation";
import { DEMO_ACCOUNTS, DEMO_OTP_CODES, DEMO_TAKEN_EMAIL } from "./authDemo";

/** Failed password attempts in a row (demo of the server-side counter). */
const MAX_LOGIN_ATTEMPTS = 5;
/** Two or more failures before a correct password counts as "unusual" and asks for a code. */
const UNUSUAL_AFTER_FAILURES = 2;

let failedLogins = 0;
const wrongCodes: Record<OtpKind, number> = { email: 0, phone: 0, login: 0, reset: 0 };

export function login(input: { role: Role; email: string; password: string }): LoginResult {
  // Locked accounts stay locked, even with the right password.
  if (failedLogins >= MAX_LOGIN_ATTEMPTS) return { status: "locked" };

  const email = input.email.trim().toLowerCase();
  const account = Object.entries(DEMO_ACCOUNTS).find(([, a]) => a.email === email);

  // Wrong email or wrong password: same answer for both, so nobody can tell which one was wrong.
  if (!account || account[1].password !== input.password) {
    failedLogins += 1;
    return failedLogins >= MAX_LOGIN_ATTEMPTS ? { status: "locked" } : { status: "invalid_credentials" };
  }

  // Password is right. Only now compare the role with the switch (never before).
  const actualRole = account[0] as Role;
  if (actualRole !== input.role) return { status: "wrong_role", actualRole };

  const unusual = failedLogins >= UNUSUAL_AFTER_FAILURES;
  failedLogins = 0;
  return unusual ? { status: "otp_required" } : { status: "ok" };
}

export function registerWithEmail(input: EmailSignupInput): SignupResult {
  return input.email.trim().toLowerCase() === DEMO_TAKEN_EMAIL ? { status: "email_taken" } : { status: "ok" };
}

export function verifyOtp(input: { kind: OtpKind; code: string }): OtpResult {
  if (wrongCodes[input.kind] >= OTP_MAX_ATTEMPTS) return { status: "locked" };

  if (input.code === DEMO_OTP_CODES[input.kind]) {
    wrongCodes[input.kind] = 0;
    return { status: "ok" };
  }

  wrongCodes[input.kind] += 1;
  const attemptsLeft = OTP_MAX_ATTEMPTS - wrongCodes[input.kind];
  return attemptsLeft <= 0 ? { status: "locked" } : { status: "incorrect", attemptsLeft };
}
