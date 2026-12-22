/**
 * PROTOTYPE ONLY – remove before release
 *
 * The "request a new invitation" state is remembered in this browser (so a reload cannot send it twice):
 * "aeco.mentor.invite.requested". Production: the server allows one request per link.
 */
import { writeStored } from "@/lib/storage";

export const INVITE_REQUESTED_KEY = "mentor.invite.requested";

export function demoRequestNewInvitation(): void {
  writeStored(INVITE_REQUESTED_KEY, true);
}

/** The demo password the invitation form starts with, so reviewers can click straight through. */
export const DEMO_INVITE_PASSWORD = "Demo@2026";
/** The Google account picked in screen 6a (does not match the invitation). */
export const DEMO_WRONG_GOOGLE_EMAIL = "a.mehta@example.com";
