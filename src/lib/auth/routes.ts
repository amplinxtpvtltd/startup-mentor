import { DEFAULT_ROLE, type Role } from "./role";

/**
 * Every page address used by the auth screens, in one place.
 * Screens never type an address by hand, so a rename is a one-line change.
 *
 * The role (and, for signup steps, the flow) travel in the address as
 * `?role=mentor` / `?flow=google`, so the page survives a refresh and the
 * server can render the right version without any browser storage.
 */

/** How the person is signing up. `google` skips the email-verification step. */
export type SignupFlow = "email" | "google";

/** Builds "/path?role=mentor&flow=google". The default role is left out to keep addresses short. */
function withParams(path: string, role: Role, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  if (role !== DEFAULT_ROLE) params.set("role", role);
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

// ---- Auth screens (built in this step) ----
export const loginPath = (role: Role) => withParams("/login", role);
export const signupPath = (role: Role, extra?: Record<string, string>) => withParams("/signup", role, extra);
export const completeSignupPath = (role: Role) => withParams("/signup/complete", role);
export const verifyEmailPath = (role: Role) => withParams("/verify-email", role);
export const verifyPhonePath = (role: Role, flow: SignupFlow) =>
  withParams("/verify-phone", role, flow === "google" ? { flow } : {});
export const verifyLoginPath = (role: Role) => withParams("/verify-login", role);
export const forgotPasswordPath = (role: Role) => withParams("/forgot-password", role);

/** Set a password from an emailed link, or after a temporary password. */
export const setPasswordPath = (token: string) => `/set-password?token=${encodeURIComponent(token)}`;

// ---- After login or signup ----
/** Where a person lands after a normal login or a confirmed login code. */
export const dashboardPath = (role: Role) => (role === "mentor" ? "/mentor/dashboard" : "/startup/dashboard");
/** First screen after signup: Startup registration wizard, Mentor onboarding wizard. */
export const afterSignupPath = (role: Role) =>
  role === "mentor" ? "/mentor/onboarding/step-1" : "/startup/register";

// ---- Legal pages (planned, shared by every portal) ----
export const LEGAL_PATHS = {
  privacy: "/privacy",
  terms: "/terms",
  support: "/support",
} as const;
