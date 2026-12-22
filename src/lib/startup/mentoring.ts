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
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getMentoringSessions: `sessions` of this startup's assignments, `session_notes` shared with the startup,
 *    `requests` (type "session") of this startup, `session_ratings` (own rows). RLS: own rows only.
 *  - sendSessionRequest: insert a `requests` row (status "pending"); the server checks the mentor exists,
 *    the agenda length (20 to 400 characters) and rate-limits requests. AmpliNxt is notified.
 *  - withdrawSessionRequest: only the startup's own pending request can be withdrawn.
 *  - submitSessionFeedback: upsert into `session_ratings` (1 to 5 stars, text up to 500 characters).
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
// PROTOTYPE ONLY – remove before release: fake data / behaviour used until Supabase is connected.
import { buildDemoMentoring, demoSendRequest, demoSubmitFeedback, demoWithdrawRequest } from "@/demo/startup/sessionsDemo";

/** An upcoming mentoring session set by AmpliNxt. Times are milliseconds (UTC). */
export interface UpcomingMentoringSession {
  id: string;
  mentorId: string;
  topic: string;
  at: number;
  minutes: number;
  /** Meeting link. Production sends it with the session. */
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

export async function getMentoringSessions(): Promise<MentoringData> {
  return buildDemoMentoring(Date.now()); // PROTOTYPE ONLY – remove before release
}

/** Sends a session request to AmpliNxt. The mentor is fixed by the page the person came from. */
export async function sendSessionRequest(input: { mentorId: string; agenda: string }): Promise<void> {
  demoSendRequest(input.mentorId, input.agenda.slice(0, AGENDA_MAX)); // PROTOTYPE ONLY – remove before release
}

export async function withdrawSessionRequest(id: string): Promise<void> {
  demoWithdrawRequest(id); // PROTOTYPE ONLY – remove before release
}

export async function submitSessionFeedback(sessionId: string, input: { stars: number; text: string }): Promise<void> {
  demoSubmitFeedback(sessionId, { stars: input.stars, text: input.text.trim().slice(0, FEEDBACK_MAX) }); // PROTOTYPE ONLY – remove before release
}

/** The Join button opens from 15 minutes before the start until the end of the session. */
export function isSessionJoinOpen(session: { at: number; minutes: number }, now: number): boolean {
  return now >= session.at - 15 * 60_000 && now <= session.at + session.minutes * 60_000;
}
