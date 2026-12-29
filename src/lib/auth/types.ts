import type { Role } from "./role";

/**
 * Data shapes shared by the auth screens and the auth API (`api.ts`).
 * Keeping them in one file means the screens and the future Supabase code
 * agree on exactly what goes in and what comes out.
 */

/** Which one-time code is being checked. */
export type OtpKind =
  | "email" //  signup: verify the email address
  | "phone" //  signup: verify the phone number
  | "login" //  risk-based login check (new device, or several failed attempts)
  | "reset"; // forgot password

/** Outcome of an email + password login. */
export type LoginResult =
  | { status: "ok" } //                         normal login: go to the dashboard
  | { status: "otp_required" } //               unusual login: ask for the login code first
  | { status: "invalid_credentials" } //        wrong email or password (same message for both, never says which)
  | { status: "locked" } //                     too many failed attempts: locked for 15 minutes
  | { status: "temp_password_expired" } //      AmpliNxt's temporary password is older than 48 hours
  | { status: "set_password"; next: string } //  temporary password is right: choose your own password first
  | { status: "wrong_role"; actualRole: Role }; // password is right, but the account is the other role

/** Outcome of checking a one-time code. */
export type OtpResult =
  | { status: "ok"; next: string } // the page to open now
  | { status: "incorrect"; attemptsLeft: number }
  | { status: "expired" } //          older than 10 minutes, or already used
  | { status: "locked" }; // 5 wrong codes: locked for 15 minutes

/** What the person typed on the email signup form. */
export interface EmailSignupInput {
  role: Role;
  fullName: string;
  email: string;
  /** Mentor only: "personal" or "company" email. */
  emailType?: "personal" | "company";
  /** Mentor only: filled when the email type is "company". */
  organisation?: string;
  countryCode: string;
  phone: string;
  password: string;
  /** Mentor only: optional "How did you hear about AmpliNxt?" answer. */
  referral?: string;
}

export type SignupResult = { status: "ok" } | { status: "email_taken" };

/** What Google tells us about the person after they sign in (used on "Complete signup"). */
export interface GoogleProfile {
  name: string;
  email: string;
  /** True for a Google Workspace (company) account, false for a personal Gmail account. */
  isWorkspace: boolean;
  /** Company name when the account is a Workspace account. */
  organisation?: string;
}

/** What the person adds on "Complete signup" (Google has no phone number or consent). */
export interface GoogleSignupInput {
  role: Role;
  fullName: string;
  emailType?: "personal" | "company";
  organisation?: string;
  countryCode: string;
  phone: string;
}

/** Where to send the browser after Google sign-in. */
export interface GoogleResult {
  next: string;
}
