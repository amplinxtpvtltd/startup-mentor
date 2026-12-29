/**
 * Requests a mentor sends to AmpliNxt about a session: a new time, or cancelling it (Mentor PRD M-19).
 * The startup never sees these directly. AmpliNxt decides and tells them (PRD §3.1).
 *
 * The database checks that the session belongs to this mentor and has not started, allows one open request
 * per session, and records who sent it and when.
 */
import { createClient } from "@/lib/supabase/client";

export type RequestType = "reschedule" | "cancel";

/** Reasons the mentor can choose. The server only accepts these. */
export const REQUEST_REASONS: Record<RequestType, readonly string[]> = {
  reschedule: ["Clash with another commitment", "Travelling", "Unwell", "Other"],
  cancel: ["Not available any more", "Conflict of interest", "Topic is outside my expertise", "Other"],
};

export const REQUEST_NOTE_MAX = 300;

/** Asks AmpliNxt to move or cancel a session. */
export async function sendSessionRequest(sessionId: string, request: { type: RequestType; reason: string; note: string }): Promise<void> {
  const { error } = await createClient().rpc("request_session_change", { p_session_id: sessionId, p_kind: request.type, p_reason: request.reason, p_note: request.note });
  if (error) throw error;
}

/** Takes the open request back. */
export async function withdrawSessionRequest(sessionId: string): Promise<void> {
  const { error } = await createClient().rpc("withdraw_session_change", { p_session_id: sessionId });
  if (error) throw error;
}
