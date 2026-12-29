/**
 * Boot Camp data (Startup PRD S-12): live workshops run by AmpliNxt's speakers.
 * An onboarded startup registers for sessions, joins them online, and sees its
 * attendance afterwards.
 *
 * This file is safe for the browser: types, helpers and the actions a button calls.
 * The page data is loaded on the server in `bootcamp.data.ts`.
 * Seats are counted inside a database lock, so two startups cannot take the last one.
 */
import { createClient } from "@/lib/supabase/client";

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
  /** Meeting link, sent only when registered and from 15 minutes before the start; "" otherwise. */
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
  /** True when AmpliNxt uploaded slides for it (the Slides button shows only then). */
  hasSlides: boolean;
}

export interface BootCampData {
  /** When the server prepared this data (milliseconds, UTC). Screens use it as "now" until their own clock takes over. */
  preparedAt: number;
  upcoming: UpcomingSession[];
  past: PastSession[];
}

/** Signs the startup up for a session (takes one seat). Fails when the session is full or has started. */
export async function registerForSession(id: string): Promise<void> {
  const { error } = await createClient().rpc("register_bootcamp_session", { p_session_id: id });
  if (error) throw error;
}

/** Puts the startup on the waitlist of a full session. */
export async function joinSessionWaitlist(id: string): Promise<void> {
  const { error } = await createClient().rpc("join_bootcamp_waitlist", { p_session_id: id });
  if (error) throw error;
}

/** Signed link (5 minutes) to the slides of a session the startup attended. The database checks the attendance. */
export async function getSessionSlidesUrl(sessionId: string): Promise<string> {
  const supabase = createClient();
  const { data: path, error } = await supabase.rpc("my_bootcamp_slides_path", { p_session_id: sessionId });
  if (error) throw error;
  if (!path) throw new Error("no_slides");
  const { data, error: linkError } = await supabase.storage.from("bootcamp-slides").createSignedUrl(path, 300);
  if (linkError) throw linkError;
  return data.signedUrl;
}

/** End of a session (milliseconds). */
export const sessionEnd = (session: { at: number; minutes: number }): number => session.at + session.minutes * 60_000;

/** The Join button opens from 15 minutes before the start until the end. */
export function isJoinOpen(session: { at: number; minutes: number }, now: number): boolean {
  return now >= session.at - 15 * 60_000 && now <= sessionEnd(session);
}
