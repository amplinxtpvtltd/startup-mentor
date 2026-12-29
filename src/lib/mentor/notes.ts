/**
 * Session notes and the mentor's feedback (Mentor PRD M-20 and M-23).
 *
 * The database checks that the session belongs to this mentor and has started, refuses any HTML tag that is not
 * on the short allowed list, and tells the startup when notes are added. Only AmpliNxt sees the rating, never the startup.
 */
import { createClient } from "@/lib/supabase/client";
import { cleanNotesHtml } from "./notesHtml";

/** Longest notes (plain text characters) and longest feedback comment. */
export const MAX_NOTES = 2000;
export const MAX_FEEDBACK = 500;

/** The rating and comment the mentor gave for one session. */
export interface SessionFeedback {
  rating: number;
  comment: string;
  at: number;
}

/** Saves the notes. Resolves with the time they were saved; throws when the save did not go through. */
export async function saveSessionNotes(sessionId: string, html: string): Promise<number> {
  const { data, error } = await createClient().rpc("save_session_notes", { p_session_id: sessionId, p_html: cleanNotesHtml(html) });
  if (error) throw error;
  return Date.parse(data as string);
}

/** Saves the mentor's rating (1 to 5) and optional comment for one session. Throws when it did not go through. */
export async function saveSessionFeedback(sessionId: string, feedback: SessionFeedback): Promise<void> {
  const { error } = await createClient().rpc("rate_session", { p_session_id: sessionId, p_rating: feedback.rating, p_comment: feedback.comment });
  if (error) throw error;
}
