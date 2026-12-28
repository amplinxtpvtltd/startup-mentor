/**
 * Session notes and the mentor's feedback (Mentor PRD M-20 and M-23).
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - saveSessionNotes: POST { sessionId, html } to the API. The server cleans the HTML again with the same
 *    allowed tags (`parseNotes`), stores it, logs who saved and when, marks the session "Notes added", and
 *    notifies the startup. Reject notes over 2,000 characters.
 *  - saveSessionFeedback: POST { sessionId, rating, comment }. Only AmpliNxt (Superadmin) sees the rating, never the startup.
 */
import { notConnected } from "@/lib/backend";

/** Longest notes (plain text characters) and longest feedback comment. */
export const MAX_NOTES = 2000;
export const MAX_FEEDBACK = 500;

/** The rating and comment the mentor gave for one session. */
export interface SessionFeedback {
  rating: number;
  comment: string;
  at: number;
}

// Not connected yet: replace with the Supabase call described above.
/** Saves the notes. Resolves with the time they were saved; throws when the save did not go through. */
export async function saveSessionNotes(sessionId: string, html: string): Promise<number> {
  void sessionId;
  void html;
  return notConnected("saveSessionNotes");
}

// Not connected yet: replace with the Supabase call described above.
/** Saves the mentor's rating (1 to 5) and optional comment for one session. Throws when it did not go through. */
export async function saveSessionFeedback(sessionId: string, feedback: SessionFeedback): Promise<void> {
  void sessionId;
  void feedback;
  return notConnected("saveSessionFeedback");
}
