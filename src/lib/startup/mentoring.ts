/**
 * Mentoring sessions of a startup (Startup PRD S-15): upcoming sessions, past sessions with the
 * mentor's notes and the startup's rating, and the startup's session requests.
 *
 * Rules (PRD §3.1):
 *  - A startup only requests SESSIONS. AmpliNxt reviews each request, accepts or rejects it, and sets
 *    the date, time and meeting link. If it accepts a first session with a mentor, it assigns the mentor.
 *  - The startup's rating and feedback go to AmpliNxt only (decided 8 Dec 2026). The mentor never sees them.
 *  - The Join link opens only from 15 minutes before the start until the end.
 *
 * This file is safe for the browser: types, helpers and the actions a button calls.
 * The page data is loaded on the server in `mentoring.data.ts`.
 */
import { createClient } from "@/lib/supabase/client";

/** An upcoming mentoring session set by AmpliNxt. Times are milliseconds (UTC). */
export interface UpcomingMentoringSession {
  id: string;
  mentorId: string;
  topic: string;
  at: number;
  minutes: number;
  /** Meeting link, sent only from 15 minutes before the start until the end; "" otherwise. */
  joinUrl: string;
}

/** A session that already happened, with the notes the mentor shared with the startup. */
export interface PastMentoringSession {
  id: string;
  mentorId: string;
  topic: string;
  at: number;
  minutes: number;
  notes: string;
}

/** pending = waiting for AmpliNxt · rejected = AmpliNxt said no (with a reason). Accepted requests become upcoming sessions. */
export interface SessionRequest {
  id: string;
  mentorId: string;
  agenda: string;
  status: "pending" | "rejected";
  /** AmpliNxt's note when rejected. */
  reason?: string;
  sentAt: number;
}

/** The startup's rating of a past session (seen by AmpliNxt only). */
export interface SessionFeedback {
  stars: number;
  text: string;
  at: number;
}

/** Just enough about a mentor to show a name and title. */
export interface MentorSummary {
  id: string;
  name: string;
  title: string;
}

export interface MentoringData {
  /** When the server prepared this data (milliseconds, UTC). */
  preparedAt: number;
  mentors: MentorSummary[];
  upcoming: UpcomingMentoringSession[];
  past: PastMentoringSession[];
  requests: SessionRequest[];
  /** The startup's ratings by session id. */
  feedback: Record<string, SessionFeedback>;
}

export const AGENDA_MIN = 20;
export const AGENDA_MAX = 400;
export const FEEDBACK_MAX = 500;

/** Sends a session request to AmpliNxt. The database checks the mentor, the agenda length and the open-request limit. */
export async function sendSessionRequest(input: { mentorId: string; agenda: string }): Promise<void> {
  const { error } = await createClient().rpc("request_mentor_session", { p_mentor_id: input.mentorId, p_agenda: input.agenda });
  if (error) throw error;
}

/** Takes back the startup's own request while it is still waiting. */
export async function withdrawSessionRequest(id: string): Promise<void> {
  const { error } = await createClient().rpc("withdraw_my_request", { p_request_id: id });
  if (error) throw error;
}

/** Saves the rating of a session that has ended (AmpliNxt only sees it). */
export async function submitSessionFeedback(sessionId: string, input: { stars: number; text: string }): Promise<void> {
  const { error } = await createClient().rpc("rate_session", {
    p_session_id: sessionId,
    p_rating: input.stars,
    p_comment: input.text,
  });
  if (error) throw error;
}

/** The Join button opens from 15 minutes before the start until the end of the session. */
export function isSessionJoinOpen(session: { at: number; minutes: number }, now: number): boolean {
  return now >= session.at - 15 * 60_000 && now <= session.at + session.minutes * 60_000;
}
