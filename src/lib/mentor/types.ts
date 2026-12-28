/**
 * Data shapes of the Mentor portal (Mentor PRD §3, M-16 to M-29).
 * Production: these come from the server API / database rows for the signed-in mentor.
 *
 * Reminder (PRD §3.1): AmpliNxt assigns startups to mentors and sets every
 * session's date, time and link. Mentors never see a startup's contact details.
 */

import type { PortalNotification } from "@/lib/portal/types";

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
  tagline: string;
  problem: string;
  solution: string;
  customers: string;
  traction: string;
  founders: Array<{ name: string; role: string }>;
  deck: { file: string; pages: number; updatedAt: number };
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
  /** Meeting link; null = AmpliNxt has not added it yet (a warning is shown). */
  link: string | null;
  /** True once notes were saved. */
  notes?: boolean;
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

/** Association with AmpliNxt (M-25). */
export interface Association {
  approvedAt: number;
  termStart: number;
  termEnd: number;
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
  /** Areas the startup wants help with. */
  help: string[];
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
  /** One-page profiles by startup id. */
  profiles: Record<string, StartupProfile>;
  assignments: Assignment[];
  sessions: MentorSession[];
  association: Association;
  notifications: PortalNotification[];
  directory: DirectoryStartup[];
  interests: Interest[];
  /** How many startups this mentor will mentor at once (Profile setting, 1 to 10). */
  capacity: number;
}
