/**
 * Auth API: the ONE place where the auth screens talk to the backend.
 *
 * Screens call only these functions and never know how they work.
 * Today every function calls the fake demo backend (`@/demo/fakeAuth`) so the
 * screens can be designed and reviewed without a server.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - Use the Supabase Auth client from `@/lib/supabase` (added in the backend step).
 *  - login(): signInWithPassword, then read the role from the returned token and
 *    compare it with `input.role`. Check the role ONLY AFTER the password is correct,
 *    so the "wrong role" message never reveals whether an email exists.
 *  - Lockout counters and the risk check (new device) run on the server (Redis).
 *  - Never log passwords, codes or tokens.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
import {
  dashboardPath,
  completeSignupPath,
  type SignupFlow,
} from "./routes";
import type { Role } from "./role";
import type {
  EmailSignupInput,
  GoogleResult,
  GoogleSignupInput,
  LoginResult,
  OtpKind,
  OtpResult,
  SignupResult,
} from "./types";
// PROTOTYPE ONLY – remove before release: fake backend used until Supabase is connected.
import * as fake from "@/demo/fakeAuth";

/** Email + password login. `role` is the switch value the person chose. */
export async function login(input: { role: Role; email: string; password: string }): Promise<LoginResult> {
  return fake.login(input); // PROTOTYPE ONLY – remove before release
}

/**
 * "Continue with Google" / "Sign up with Google".
 * Production: starts the Google OAuth redirect (the browser leaves the page).
 * Prototype: returns the next page straight away.
 */
export async function continueWithGoogle(input: { role: Role; intent: "login" | "signup" }): Promise<GoogleResult> {
  // PROTOTYPE ONLY – remove before release: skips Google and goes straight on.
  return { next: input.intent === "login" ? dashboardPath(input.role) : completeSignupPath(input.role) };
}

/** Creates an account from the email signup form. The role is stored on the account and cannot be changed later. */
export async function registerWithEmail(input: EmailSignupInput): Promise<SignupResult> {
  return fake.registerWithEmail(input); // PROTOTYPE ONLY – remove before release
}

/** Saves the phone number and consent for a Google signup. The page after this is the phone code check. */
export async function completeGoogleSignup(input: GoogleSignupInput): Promise<{ next: SignupFlow }> {
  void input; // PROTOTYPE ONLY – remove before release: nothing to save yet
  return { next: "google" };
}

/** Checks a 6-digit code. The page never knows the right code; the server decides. */
export async function verifyOtp(input: {
  kind: OtpKind;
  code: string;
  /** Login code only: remember this device for 30 days so the code is not asked again. */
  rememberDevice?: boolean;
}): Promise<OtpResult> {
  return fake.verifyOtp(input); // PROTOTYPE ONLY – remove before release
}

/** Sends a fresh code (the old one stops working). */
export async function resendOtp(kind: OtpKind): Promise<void> {
  void kind; // PROTOTYPE ONLY – remove before release: nothing is sent
}

/**
 * Forgot password, step 1: asks the server to email a code.
 * The answer is always the same, whether or not the email has an account,
 * so nobody can use this form to find out who is registered.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  void email; // PROTOTYPE ONLY – remove before release: nothing is sent
}

/** Forgot password, last step: saves the new password after the code was accepted. */
export async function resetPassword(newPassword: string): Promise<void> {
  void newPassword; // PROTOTYPE ONLY – remove before release: nothing is saved
}
