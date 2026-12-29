/**
 * Data shapes of the Mentor portal (Mentor PRD §3, M-16 to M-29).
 * They are filled on the server from the signed-in mentor's own rows (`api.data.ts`).
 *
 * Reminder (PRD §3.1): AmpliNxt assigns startups to mentors and sets every
 * session's date, time and link. Mentors never see a startup's contact details.
 */

/** A startup this mentor is, or was, assigned to. */
export interface MentorStartup {
  id: string;
  name: string;
  initials: string;
  category: string;
  stage: string;
  city: string;
}

/** One-page startup profile shown to the assigned mentor (M-18). Contact details are never included. */
export interface StartupProfile {
  problem: string;
  solution: string;
  customers: string;
  traction: string;
  founders: Array<{ name: string; role: string }>;
  /** Null when there is no pitch deck, or the assignment has ended (the file is then closed). */
  deck: { file: string; size: number; updatedAt: number } | null;
}

/** new = assigned, not started · active = mentoring now · ended = closed (M-24). */
export type AssignmentStatus = "new" | "active" | "ended";

/** Assignment of a startup to this mentor (M-17 / M-18). Read-only for the mentor. */
export interface Assignment {
  id: string;
  startupId: string;
  status: AssignmentStatus;
  /** Ended only: finished normally, or closed early. */
  closure?: "completed" | "early";
  closeReason?: string;
  assignedAt: number;
  endedAt?: number;
  /** One-line mentoring goal. */
  goal: string;
  /** The startup's longer note. */
  detail: string;
  /** Areas the startup wants help with. */
  focus: string[];
}

/** A mentoring session (M-19 / M-20). Scheduled by AmpliNxt. All times are milliseconds (UTC). */
export interface MentorSession {
  id: string;
  startupId: string;
  topic: string;
  start: number;
  minutes: number;
  /** Meeting link. The server sends it only from 15 minutes before the start until the end; null at any other time. */
  link: string | null;
  /** AmpliNxt has added a meeting link (even while `link` is still closed). */
  linkAdded: boolean;
  /** True once notes were saved. */
  notes: boolean;
  /** Saved notes as limited HTML (<p>, <strong>, <em>, <ul>, <ol>, <li>, <br>). ALWAYS sanitize before showing. */
  notesHtml?: string;
  notesSavedAt?: number;
  /** AmpliNxt called the session off. */
  cancelled?: { at: number; reason: string };
  /** The mentor's own rating of the startup for this session. */
  mentorFeedback?: { rating: number; comment: string; at: number };
  /** A request the mentor sent to AmpliNxt about this session that is still waiting (absent when none). */
  request?: SessionRequest;
}

/** A request the mentor sent to AmpliNxt about one session: a new time, or cancelling it (Mentor PRD M-19). */
export interface SessionRequest {
  type: "reschedule" | "cancel";
  reason: string;
  note: string;
  /** When it was sent (milliseconds, UTC). */
  at: number;
}

/** A startup in the "Find startups" directory (M-28). Summary fields only. */
export interface DirectoryStartup {
  id: string;
  name: string;
  initials: string;
  category: string;
  city: string;
  stage: string;
  summary: string;
  /** The startup's innovation domains (as people read them). */
  domains: string[];
  /** Fits the mentor's domains (used by the "Recommended" sort). */
  match: boolean;
  addedAt: number;
  problem: string;
  solution: string;
  customers: string;
}

/** An "offer to mentor" the mentor sent to a startup (My interest tab). */
export interface Interest {
  startupId: string;
  status: "sent" | "declined";
  at: number;
  focus?: string[];
  note?: string;
  reviewedAt?: number;
  /** AmpliNxt's note when declined. */
  reason?: string;
}

/** Everything the logged-in Mentor pages load for the signed-in mentor. */
export interface MentorData {
  /** When the server prepared this data (milliseconds, UTC). Relative texts are worked out from it. */
  now: number;
  startups: MentorStartup[];
  assignments: Assignment[];
  sessions: MentorSession[];
  directory: DirectoryStartup[];
  interests: Interest[];
  /** How many startups this mentor will mentor at once (Profile setting, 1 to 10). */
  capacity: number;
}
