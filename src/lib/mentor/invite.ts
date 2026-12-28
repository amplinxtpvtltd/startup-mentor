/**
 * Mentor invitations (Mentor PRD M-06 and invitation states). AmpliNxt invites a mentor by e-mail; the link carries a
 * one-time token that is valid for 7 days.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getInvitation: look the token up on the server. It returns the invited e-mail (never taken from the address),
 *    or says the link has expired (7 days) or was already used.
 *  - acceptInvitation: the server sets the password against the token, marks the invitation used and sends the e-mail code.
 *  - acceptInvitationWithGoogle: Google OAuth carrying the token; the server checks that the Google e-mail equals
 *    the invited e-mail and returns "ok" or "email_mismatch" (with the Google e-mail).
 *  - requestNewInvitation: POST with the old token; the server allows one request per link and logs it.
 */
import { notConnected } from "@/lib/backend";

export type InvitationResult = { status: "valid"; email: string } | { status: "expired" } | { status: "used" };

/** Looks the token up on the server: valid (with the invited e-mail), expired or already used. */
// Not connected yet: replace with the Supabase call described above.
export async function getInvitation(token: string | undefined): Promise<InvitationResult> {
  void token;
  return notConnected("getInvitation");
}

/** Sets the password and starts the e-mail check. Resolves when the invitation is accepted. */
// Not connected yet: replace with the Supabase call described above.
export async function acceptInvitation(input: { token: string | undefined; password: string }): Promise<void> {
  void input;
  return notConnected("acceptInvitation");
}

/**
 * Outcome of "Continue with Google" on the invitation page.
 *  - ok: the Google e-mail equals the invited e-mail; the page opens "Complete signup" next.
 *  - email_mismatch: the person chose another Google account; `googleEmail` is the address Google returned,
 *    so the page can say which account was picked.
 */
export type InviteGoogleResult = { status: "ok" } | { status: "email_mismatch"; googleEmail: string };

/**
 * "Continue with Google" for an invitation. Production: Google OAuth with the invitation token; the server compares
 * the Google e-mail with the invited e-mail and returns the result above (the browser never decides).
 */
// Not connected yet: replace with the Supabase call described above.
export async function acceptInvitationWithGoogle(input: { token: string | undefined }): Promise<InviteGoogleResult> {
  void input;
  return notConnected("acceptInvitationWithGoogle");
}

/** Asks AmpliNxt for a new invitation after the old one expired. */
// Not connected yet: replace with the Supabase call described above.
export async function requestNewInvitation(): Promise<void> {
  return notConnected("requestNewInvitation");
}
