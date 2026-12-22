/**
 * Mentor invitations (Mentor PRD M-06 and invitation states). AmpliNxt invites a mentor by e-mail; the link carries a
 * one-time token that is valid for 7 days.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getInvitation: look the token up on the server. It returns the invited e-mail (never taken from the address),
 *    or says the link has expired (7 days) or was already used.
 *  - acceptInvitation: the server sets the password against the token, marks the invitation used and sends the e-mail code.
 *    For "Continue with Google" the server checks that the Google e-mail equals the invited e-mail.
 *  - requestNewInvitation: POST with the old token; the server allows one request per link and logs it.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
import { demoRequestNewInvitation } from "@/demo/mentor/inviteDemo";

export type InvitationResult = { status: "valid"; email: string } | { status: "expired" } | { status: "used" };

/** PROTOTYPE ONLY – remove before release: the demo token "expired" or "used" shows those states; anything else is valid. */
export async function getInvitation(token: string | undefined): Promise<InvitationResult> {
  if (token === "expired") return { status: "expired" };
  if (token === "used") return { status: "used" };
  return { status: "valid", email: "anil.mehta@example.com" };
}

/** Sets the password and starts the e-mail check. Resolves when the invitation is accepted. */
export async function acceptInvitation(input: { token: string | undefined; password: string }): Promise<void> {
  void input; // PROTOTYPE ONLY – remove before release: nothing is stored
}

/** Asks AmpliNxt for a new invitation after the old one expired. */
export async function requestNewInvitation(): Promise<void> {
  demoRequestNewInvitation(); // PROTOTYPE ONLY – remove before release
}
