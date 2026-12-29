/**
 * Auth API: the ONE place where the auth screens talk to the backend.
 *
 * Screens call only these functions and never know how they work.
 * Connected: `login` (Supabase Auth, email + password).
 * Not connected yet: every other function below is a stub that calls `notConnected(...)`
 * and throws until its Supabase code is written. Each screen already catches that error
 * and shows its normal error message.
 *
 * ---- Still to do before go-live ----
 *  - Lockout counters and the risk check (new device -> login code) run on the server
 *    (Redis, System Design). Until then login never answers "otp_required", and "locked"
 *    only comes from Supabase's own rate limit.
 *  - Signup, codes, Google and password reset: replace each stub below.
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
import { createClient } from "@/lib/supabase/client";
import { isRole } from "./role";

/** Email + password login. `role` is the switch value the person chose. */
export async function login(input: { role: Role; email: string; password: string }): Promise<LoginResult> {
  const supabase = createClient();

  // 1. Check the password with Supabase Auth. On success the session is saved in cookies.
  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });

  if (error) {
    // Wrong email OR wrong password: one answer for both, so nobody learns which emails exist.
    if (error.code === "invalid_credentials") return { status: "invalid_credentials" };
    // Supabase's own rate limit (too many tries): show the "locked" message.
    if (error.code === "over_request_rate_limit" || error.status === 429) return { status: "locked" };
    // Anything else (network, server, email not confirmed): the screen shows its safe message.
    throw error;
  }

  // 2. Only now, with the password proven, read the account's real role. It comes from the
  //    person's own `profiles` row (RLS: a person reads only their own row), never from the switch.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    await supabase.auth.signOut();
    throw profileError;
  }

  // No profile, a suspended account, or an AmpliNxt team account (they use the Superadmin
  // panel): sign out again and give the same answer as a wrong password.
  if (!profile || profile.status !== "active" || !isRole(profile.role)) {
    await supabase.auth.signOut();
    return { status: "invalid_credentials" };
  }

  // 3. Right password, other portal: sign out and point the person to the right login form.
  if (profile.role !== input.role) {
    await supabase.auth.signOut();
    return { status: "wrong_role", actualRole: profile.role };
  }

  return { status: "ok" };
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
