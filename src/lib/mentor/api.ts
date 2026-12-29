/**
 * Shapes shared by the Mentor pages, and the one file link a button asks for (Mentor PRD section 3).
 * Safe for the browser. The page data is loaded on the server in `api.data.ts`.
 */
import type { MentorSession, MentorStartup } from "@/lib/mentor/types";
import { createClient } from "@/lib/supabase/client";

/** One session with its startup, for the session notes page. */
export interface SessionDetail {
  now: number;
  session: MentorSession;
  startup: MentorStartup;
  /** The assignment of this startup, so its name can link to the request page. */
  assignmentId: string | null;
}

/** What the "association ended" page shows: when it ended and the read-only archive counts. */
export interface EndedAssociation {
  /** When the association ended (milliseconds, UTC). */
  endedAt: number;
  /** Every startup ever assigned to this mentor. */
  pastStartups: number;
  /** Every session that took place (not cancelled). */
  pastSessions: number;
}

/**
 * Signed link (5 minutes) to the pitch deck of an assigned startup, from private storage.
 * The database gives the file only while this mentor is active and the assignment is running.
 */
export async function getStartupDeckUrl(assignmentId: string): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("my_startup_deck", { p_assignment_id: assignmentId }).maybeSingle<{ storage_path: string }>();
  if (error) throw error;
  if (!data) throw new Error("no_deck");
  const { data: link, error: linkError } = await supabase.storage.from("startup-docs").createSignedUrl(data.storage_path, 300);
  if (linkError) throw linkError;
  return link.signedUrl;
}
