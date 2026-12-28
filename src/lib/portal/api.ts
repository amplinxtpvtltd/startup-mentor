/**
 * Portal API: what the shell (not a specific page) asks the backend to do.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - markNotificationsRead: UPDATE the `notifications` rows of the signed-in user (RLS allows own rows only).
 *  - sendSupportMessage: insert into `support_messages`; the AmpliNxt team replies by email.
 *    The server checks the length, cleans the text, and rate-limits sends.
 */
import { notConnected } from "@/lib/backend";
import type { Role } from "@/lib/auth/role";

/** Support message limits (characters). The server enforces the same limits. */
export const SUPPORT_MIN = 10;
export const SUPPORT_MAX = 500;

/** Marks notifications as read for the signed-in person. `allReadIds` is the full list of read ids after the change. */
// Not connected yet: replace with the Supabase call described above.
export async function markNotificationsRead(role: Role, allReadIds: string[]): Promise<void> {
  void role;
  void allReadIds;
  return notConnected("markNotificationsRead");
}

/** Sends a message to the AmpliNxt support team. `page` is the page the person was on. */
// Not connected yet: replace with the Supabase call described above.
export async function sendSupportMessage(input: { message: string; page: string }): Promise<void> {
  void input;
  return notConnected("sendSupportMessage");
}
