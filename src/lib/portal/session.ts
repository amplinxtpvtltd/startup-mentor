/**
 * Loads the signed-in person for a portal layout (server side).
 *
 * ---- Before go-live (PRODUCTION: replace the body) ----
 *  1. Read the signed-in user from the Supabase Auth cookie.
 *  2. No user, or the account's role is not `role`: redirect to the login page (`loginPath(role)`).
 *     Mentor only: while the mentor is not yet active, redirect to the onboarding / approval screens.
 *  3. Load the access state (`startups` / `mentors`) and the person's `notifications`,
 *     and return them as a `PortalSession`. The access state is set by AmpliNxt on the server;
 *     the browser never decides it (Startup PRD section 2.2, Mentor PRD section 2.3).
 *  The row-level security rules make sure every query sees only this person's own rows.
 */
import { notConnected } from "@/lib/backend";
import type { Role } from "@/lib/auth/role";
import type { PortalSession } from "./types";

// Not connected yet: replace with the Supabase call described above.
export async function getPortalSession(role: Role): Promise<PortalSession> {
  void role;
  return notConnected("getPortalSession");
}
