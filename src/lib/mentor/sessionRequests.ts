/**
 * Requests a mentor sends to AmpliNxt about a session: a new time, or cancelling it (Mentor PRD M-19).
 * The startup never sees these directly. AmpliNxt decides and tells them (PRD §3.1).
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - POST { sessionId, type, reason, note } to the API. The server records who sent it and when (audit trail),
 *    checks the session belongs to this mentor and has not started, and returns the request with each session.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
// PROTOTYPE ONLY – remove before release: the demo keeps requests in browser storage.
import { removeSessionRequest, saveSessionRequest } from "@/demo/mentor/mentorStore";

export type RequestType = "reschedule" | "cancel";

/** Reasons the mentor can choose. The server only accepts these. */
export const REQUEST_REASONS: Record<RequestType, readonly string[]> = {
  reschedule: ["Clash with another commitment", "Travelling", "Unwell", "Other"],
  cancel: ["Not available any more", "Conflict of interest", "Topic is outside my expertise", "Other"],
};

export const REQUEST_NOTE_MAX = 300;

export async function sendSessionRequest(sessionId: string, request: { type: RequestType; reason: string; note: string }): Promise<void> {
  saveSessionRequest(sessionId, { ...request, at: Date.now() }); // PROTOTYPE ONLY – remove before release
}

export async function withdrawSessionRequest(sessionId: string): Promise<void> {
  removeSessionRequest(sessionId); // PROTOTYPE ONLY – remove before release
}
