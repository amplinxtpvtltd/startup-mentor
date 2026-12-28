/**
 * Auth API: the ONE place where the auth screens talk to the backend.
 *
 * Screens call only these functions and never know how they work.
 * No backend is connected yet: every function below is a stub that calls
 * `notConnected(...)` and throws until the real Supabase code is written.
 * Each screen already catches that error and shows its normal error message.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - Use the Supabase Auth client from `@/lib/supabase` (added in the backend step).
 *  - login(): signInWithPassword, then read the role from the returned token and
 *    compare it with `input.role`. Check the role ONLY AFTER the password is correct,
 *    so the "wrong role" message never reveals whether an email exists.
 *  - Lockout counters and the risk check (new device) run on the server (Redis).
 *  - Never log passwords, codes or tokens.
 */
import type { SignupFlow } from "./routes";
import type { Role } from "./role";
import type {
  EmailSignupInput,
  GoogleProfile,
  GoogleResult,
  GoogleSignupInput,
  LoginResult,
  OtpKind,
  OtpResult,
  SignupResult,
} from "./types";
import { notConnected } from "@/lib/backend";

/** Email + password login. `role` is the switch value the person chose. */
export async function login(input: { role: Role; email: string; password: string }): Promise<LoginResult> {
// Not connected yet: replace with the Supabase call described above.
  void input;
  return notConnected("login");
}

/**
 * "Continue with Google" / "Sign up with Google".
 * Production: starts the Google OAuth redirect (the browser leaves the page).
 */
export async function continueWithGoogle(input: { role: Role; intent: "login" | "signup" }): Promise<GoogleResult> {
// Not connected yet: replace with the Supabase call described above.
  void input;
  return notConnected("continueWithGoogle");
}

/** Creates an account from the email signup form. The role is stored on the account and cannot be changed later. */
export async function registerWithEmail(input: EmailSignupInput): Promise<SignupResult> {
// Not connected yet: replace with the Supabase call described above.
  void input;
  return notConnected("registerWithEmail");
}

/** Saves the phone number and consent for a Google signup. The page after this is the phone code check. */
export async function completeGoogleSignup(input: GoogleSignupInput): Promise<{ next: SignupFlow }> {
// Not connected yet: replace with the Supabase call described above.
  void input;
  return notConnected("completeGoogleSignup");
}

/** Checks a 6-digit code. The page never knows the right code; the server decides. */
export async function verifyOtp(input: {
  kind: OtpKind;
  code: string;
  /** Login code only: remember this device for 30 days so the code is not asked again. */
  rememberDevice?: boolean;
}): Promise<OtpResult> {
// Not connected yet: replace with the Supabase call described above.
  void input;
  return notConnected("verifyOtp");
}

/** Sends a fresh code (the old one stops working). */
export async function resendOtp(kind: OtpKind): Promise<void> {
// Not connected yet: replace with the Supabase call described above.
  void kind;
  return notConnected("resendOtp");
}

/**
 * Forgot password, step 1: asks the server to email a code.
 * The answer is always the same, whether or not the email has an account,
 * so nobody can use this form to find out who is registered.
 */
export async function requestPasswordReset(email: string): Promise<void> {
// Not connected yet: replace with the Supabase call described above.
  void email;
  return notConnected("requestPasswordReset");
}

/** Forgot password, last step: saves the new password after the code was accepted. */
export async function resetPassword(newPassword: string): Promise<void> {
// Not connected yet: replace with the Supabase call described above.
  void newPassword;
  return notConnected("resetPassword");
}

/**
 * The already-masked email or phone a code was sent to ("p***@company.com"), read from the
 * signup / login session on the server. Never taken from the page address.
 * Phone codes: the server returns the masked number; email and login codes: the masked email.
 */
export async function getCodeTarget(kind: Exclude<OtpKind, "reset">): Promise<string> {
// Not connected yet: replace with the Supabase call described above.
  void kind;
  return notConnected("getCodeTarget");
}

/** The Google name and email of the person who just signed in with Google (for "Complete signup"). Read from the server session. */
export async function getGoogleProfile(): Promise<GoogleProfile> {
// Not connected yet: replace with the Supabase call described above.
  return notConnected("getGoogleProfile");
}
