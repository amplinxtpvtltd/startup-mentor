/**
 * Boot Camp data (Startup PRD S-12): live workshops run by AmpliNxt's speakers.
 * An onboarded startup registers for sessions, joins them online, and sees its
 * attendance afterwards.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getBootCamp: `bootcamp_sessions` (seats, speaker, time, status for this startup) and
 *    `bootcamp_registrations` (the startup's own rows; RLS). Attendance comes from the Join log.
 *  - registerForSession: server function that checks the seat count and creates the registration in ONE
 *    transaction, so two startups cannot take the last seat. It returns the new status.
 *  - joinWaitlist: same, for a full session; AmpliNxt emails when a seat opens.
 *  - The meeting link (`joinUrl`) is sent only for sessions the startup registered for, and the Join button
 *    opens it only from 15 minutes before the start until the end.
 *  - Slides are private files served through short-lived signed links (System Design §8).
 */
import { notConnected } from "@/lib/backend";

/**
 * open        seats left, can register
 * registered  the startup is signed up (green badge + Join)
 * full        no seats left, can join the waitlist
 * waitlist    on the waitlist (AmpliNxt emails if a seat opens)
 */
export type SessionStatus = "open" | "registered" | "full" | "waitlist";

/** A boot camp session that has not happened yet. All times are milliseconds (UTC). */
export interface UpcomingSession {
  id: string;
  title: string;
  speaker: string;
  /** Speaker's role, e.g. "Growth advisor". */
  role: string;
  at: number;
  minutes: number;
  seatsLeft: number;
  capacity: number;
  status: SessionStatus;
  /** Meeting link. Production sends it only for registered sessions. */
  joinUrl: string;
}

/** A session that already happened, with whether this startup joined it. */
export interface PastSession {
  id: string;
  title: string;
  speaker: string;
  role: string;
  at: number;
  minutes: number;
  attended: boolean;
}

export interface BootCampData {
  /** When the server prepared this data (milliseconds, UTC). Screens use it as "now" until their own clock takes over. */
  preparedAt: number;
  upcoming: UpcomingSession[];
  past: PastSession[];
}

// Not connected yet: replace with the Supabase call described above.
export async function getBootCamp(): Promise<BootCampData> {
  return notConnected("getBootCamp");
}

/** Signs the startup up for a session (takes one seat). */
// Not connected yet: replace with the Supabase call described above.
export async function registerForSession(id: string): Promise<void> {
  void id;
  return notConnected("registerForSession");
}

/** Puts the startup on the waitlist of a full session. */
// Not connected yet: replace with the Supabase call described above.
export async function joinSessionWaitlist(id: string): Promise<void> {
  void id;
  return notConnected("joinSessionWaitlist");
}

/**
 * Short-lived signed link to the slide deck of a session the startup attended (private storage).
 * The Slides button calls this and opens the link; it fails into the screen's error message until connected.
 */
// Not connected yet: replace with the Supabase call described above.
export async function getSessionSlidesUrl(sessionId: string): Promise<string> {
  void sessionId;
  return notConnected("getSessionSlidesUrl");
}

/** End of a session (milliseconds). */
export const sessionEnd = (session: { at: number; minutes: number }): number => session.at + session.minutes * 60_000;

/** The Join button opens from 15 minutes before the start until the end. */
export function isJoinOpen(session: { at: number; minutes: number }, now: number): boolean {
  return now >= session.at - 15 * 60_000 && now <= sessionEnd(session);
}
