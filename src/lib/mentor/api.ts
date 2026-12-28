/**
 * Functions the Mentor pages call to load data (Mentor PRD §3).
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - Load only the rows of the signed-in mentor (`mentor_assignments`, `sessions`, `interests`,
 *    `startups` summaries). Row-level security limits every query to this mentor.
 *  - Never return a startup's contact details to a mentor (PRD §3.1).
 */
import { notConnected } from "@/lib/backend";
import type { RequestDetail } from "@/lib/mentor/request";
import type { MentorSession, MentorStartup } from "@/lib/mentor/types";
import type { MentorData } from "@/lib/mentor/types";

/** Loads everything the Mentor pages show. */
// Not connected yet: replace with the Supabase call described above.
export async function getMentorData(): Promise<MentorData> {
  return notConnected("getMentorData");
}

/**
 * Loads one assignment with its startup profile and this mentor's sessions with it.
 * Returns null when the id is not one of this mentor's assignments (a bad or old link).
 * `status` is "withdrawn" when the startup withdrew its request.
 */
// Not connected yet: replace with the Supabase call described above.
export async function getMentorRequest(id: string): Promise<RequestDetail | null> {
  void id;
  return notConnected("getMentorRequest");
}

/** One session with its startup, for the session notes page. */
export interface SessionDetail {
  now: number;
  session: MentorSession;
  startup: MentorStartup;
  /** The assignment of this startup, so its name can link to the request page. */
  assignmentId: string | null;
}

/** Loads one session of this mentor. Returns null when the id is not theirs (a bad or old link). */
// Not connected yet: replace with the Supabase call described above.
export async function getMentorSession(id: string): Promise<SessionDetail | null> {
  void id;
  return notConnected("getMentorSession");
}

/** A startup of the directory with everything its profile page needs. Null when the id is not in the directory. */
// Not connected yet: replace with the Supabase call described above.
export async function getDirectoryStartup(id: string): Promise<{ data: MentorData; startup: MentorData["directory"][number] } | null> {
  void id;
  return notConnected("getDirectoryStartup");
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

// Not connected yet: replace with the Supabase call described above.
export async function getEndedAssociation(): Promise<EndedAssociation> {
  return notConnected("getEndedAssociation");
}

/**
 * Short-lived signed link to the pitch deck of an assigned startup (private storage).
 * The server checks the assignment belongs to this mentor before signing the link.
 * "View pitch deck" calls this and opens the link; it fails into the screen's error toast until connected.
 */
// Not connected yet: replace with the Supabase call described above.
export async function getStartupDeckUrl(assignmentId: string): Promise<string> {
  void assignmentId;
  return notConnected("getStartupDeckUrl");
}
