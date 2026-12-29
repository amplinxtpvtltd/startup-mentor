/**
 * Monitoring (SA-16 + Session feedback SA-06, Superadmin PRD §6.6) — API seam. Server-only:
 * import types only from client files.
 *
 * Privacy (PRD §3 "Ratings", §9): both session ratings are visible to AmpliNxt only. They are never
 * returned to a mentor or a startup, and this panel shows them only in the Monitoring section.
 *
 * How it works: database functions `admin_monitoring_mentors`, `admin_mentor_monitoring` and
 * `admin_session_feedback` (Super Admin only, checked first). Search, filters and paging happen there.
 *  - "Startups" = assigned now (new or active). "Sessions" = held: not cancelled, and the end time has passed.
 *  - No email or phone is returned.
 */
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

/** Rows per page on both lists (server paging, CONVENTIONS §4.7). */
export const MONITORING_PAGE_SIZE = 20;

/** A page of rows plus the total count for the pager. */
export interface Page<T> {
  rows: T[];
  total: number;
}

/** Monitoring → Mentors list row. */
export interface MonitoringMentorRow {
  id: string;
  fullName: string;
  /** Max startups this mentor may have at once. */
  capacity: number;
  activeStartups: number;
  /** Sessions held, across all of the mentor's startups. */
  sessions: number;
}

/** State of one mentor ↔ startup assignment. */
export type AssignmentState = "active" | "completed" | "closed_early";

/** What people read for each assignment state (the prototype shows it as plain text, not a pill). */
export const ASSIGNMENT_STATE_LABEL: Record<AssignmentState, string> = {
  active: "Active",
  completed: "Completed",
  closed_early: "Closed early",
};

/** One startup the mentor has worked with. */
export interface MentorAssignment {
  /** The assignment. One startup can appear twice: ended before, and assigned again later. */
  id: string;
  startupId: string;
  startupName: string;
  state: AssignmentState;
  sessions: number;
  /** Only when closed early. */
  closeReason: string | null;
}

/** Monitoring → mentor detail (Screen 22a). */
export interface MentorMonitoring {
  id: string;
  fullName: string;
  /** Designation; null when the mentor gave none. */
  title: string | null;
  capacity: number;
  assignments: MentorAssignment[];
  /** Whole numbers 1–5: the mentor's ratings of startups. */
  mentorRatings: number[];
  /** Whole numbers 1–5: startups' ratings of this mentor's sessions. */
  startupRatings: number[];
}

/** One Session feedback row. A side that has not rated yet is null. */
export interface SessionFeedbackRow {
  sessionId: string;
  sessionTitle: string;
  startupId: string;
  startupName: string;
  mentorId: string;
  mentorName: string;
  mentorRating: number | null;
  mentorComment: string | null;
  startupRating: number | null;
  startupComment: string | null;
}

/** Session feedback filters (all optional = "All"). */
export interface SessionFeedbackFilters {
  mentorId?: string;
  startupId?: string;
  /** 1–5: matches either side's rating. */
  rating?: number;
  page: number;
}

/** A choice in a filter drop-down. */
export interface FilterOption {
  id: string;
  name: string;
}

export interface SessionFeedbackPage extends Page<SessionFeedbackRow> {
  mentors: FilterOption[];
  startups: FilterOption[];
}

/** Monitoring → Mentors, searched by name and paged on the server. */
export async function listMonitoringMentors(query: { q: string; page: number }): Promise<Page<MonitoringMentorRow>> {
  const data = must("admin_monitoring_mentors", await (await createClient()).rpc("admin_monitoring_mentors", {
    p_q: query.q, p_page: query.page, p_size: MONITORING_PAGE_SIZE,
  })) as { total: number; rows: { id: string; name: string; capacity: number; startups: number; sessions: number }[] };
  return {
    total: data.total,
    rows: data.rows.map((m) => ({ id: m.id, fullName: m.name, capacity: m.capacity, activeStartups: m.startups, sessions: m.sessions })),
  };
}

/** One mentor's monitoring detail, or null when the id is unknown. */
export async function getMentorMonitoring(id: string): Promise<MentorMonitoring | null> {
  if (!isUuid(id)) return null;
  const m = must("admin_mentor_monitoring", await (await createClient()).rpc("admin_mentor_monitoring", { p_id: id })) as {
    id: string; name: string; title: string | null; capacity: number; mentor_ratings: number[]; startup_ratings: number[];
    assignments: { id: string; startup_id: string; startup: string; state: AssignmentState; sessions: number; close_reason: string | null }[];
  } | null;
  if (!m) return null;
  return {
    id: m.id,
    fullName: m.name,
    title: m.title,
    capacity: m.capacity,
    assignments: m.assignments.map((a) => ({
      id: a.id, startupId: a.startup_id, startupName: a.startup, state: a.state, sessions: a.sessions, closeReason: a.close_reason,
    })),
    mentorRatings: m.mentor_ratings,
    startupRatings: m.startup_ratings,
  };
}

/** Session feedback, filtered and paged on the server. */
export async function listSessionFeedback(filters: SessionFeedbackFilters): Promise<SessionFeedbackPage> {
  // A hand-typed id that is not a real one is dropped, like any unknown filter.
  const id = (value: string | undefined) => (value && isUuid(value) ? value : null);
  const data = must("admin_session_feedback", await (await createClient()).rpc("admin_session_feedback", {
    p_mentor: id(filters.mentorId), p_startup: id(filters.startupId), p_rating: filters.rating ?? null,
    p_page: filters.page, p_size: MONITORING_PAGE_SIZE,
  })) as {
    total: number; mentors: FilterOption[]; startups: FilterOption[];
    rows: {
      id: string; topic: string; startup_id: string; startup: string; mentor_id: string; mentor: string;
      mentor_rating: number | null; mentor_comment: string | null; startup_rating: number | null; startup_comment: string | null;
    }[];
  };
  return {
    total: data.total,
    mentors: data.mentors,
    startups: data.startups,
    rows: data.rows.map((r) => ({
      sessionId: r.id, sessionTitle: r.topic, startupId: r.startup_id, startupName: r.startup, mentorId: r.mentor_id, mentorName: r.mentor,
      mentorRating: r.mentor_rating, mentorComment: r.mentor_comment, startupRating: r.startup_rating, startupComment: r.startup_comment,
    })),
  };
}
