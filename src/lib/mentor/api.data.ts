/**
 * Loads the logged-in Mentor pages (Mentor PRD M-16 to M-29) on the server.
 *
 * Every query runs as the signed-in mentor: Row Level Security and the views return only what this mentor may see.
 * The views never contain contact details of a startup, and give the meeting link only from 15 minutes before the start.
 */
import { cache } from "react";
import { CATEGORIES, DOMAINS, STAGES } from "@/lib/startup/options";
import { createClient } from "@/lib/supabase/server";
import { toMs } from "@/lib/supabase/values";
import type { EndedAssociation, SessionDetail } from "./api";
import type { RequestDetail } from "./request";
import type { Assignment, DirectoryStartup, Interest, MentorData, MentorSession, MentorStartup } from "./types";

/** An id from the address is only used when it looks like one; anything else is "not found". */
const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

/** The words people read for a stored key; an unknown key is shown as it is. */
const label = (map: Record<string, string>, key: string | null) => (key ? (map[key] ?? key) : "");

/** "Beam Builders" becomes "BB", "Beamly" becomes "BE". */
function initialsOf(name: string): string {
  const [first = "", second] = name.trim().split(/\s+/);
  return (second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)).toUpperCase();
}

/** The parts of a request's details these pages use. */
interface OfferDetails {
  focus?: string[];
  note?: string;
}
interface ChangeDetails {
  kind: "reschedule" | "cancel";
  reason: string;
  note: string;
}

/** All rows of the signed-in mentor. One load per request, shared by the functions below. */
const loadRows = cache(async () => {
  const supabase = await createClient();
  const [mentor, startups, assignments, sessions, notes, ratings, requests] = await Promise.all([
    supabase.from("mentors").select("domains, capacity, term_end").single(),
    supabase.from("startups_for_mentors").select("id, name, category, stage, city, domains, problem, solution, customer, traction, added_at, founders, assigned"),
    supabase.from("mentor_assignments").select("id, startup_id, status, closure, close_reason, goal, detail, focus, assigned_at, ended_at").order("assigned_at", { ascending: false }),
    supabase.from("mentor_sessions").select("id, assignment_id, startup_id, topic, starts_at, duration_minutes, status, cancel_reason, cancelled_at, link_added, meeting_link"),
    supabase.from("session_notes").select("session_id, saved_at"),
    supabase.from("session_ratings").select("session_id, rating, comment, updated_at"),
    supabase
      .from("requests")
      .select("type, status, startup_id, session_id, payload, reason, note, created_at, decided_at")
      .in("type", ["offer_to_mentor", "reschedule_cancel"])
      .in("status", ["pending", "not_this_time", "rejected"])
      .order("created_at", { ascending: false }),
  ]);
  for (const result of [mentor, startups, assignments, sessions, notes, ratings, requests]) if (result.error) throw result.error;
  return { mentor: mentor.data!, startups: startups.data!, assignments: assignments.data!, sessions: sessions.data!, notes: notes.data!, ratings: ratings.data!, requests: requests.data! };
});

type Rows = Awaited<ReturnType<typeof loadRows>>;

const toStartup = (s: Rows["startups"][number]): MentorStartup => ({
  id: s.id,
  name: s.name ?? "",
  initials: initialsOf(s.name ?? ""),
  category: label(CATEGORIES, s.category),
  stage: label(STAGES, s.stage),
  city: s.city ?? "",
});

const toAssignment = (a: Rows["assignments"][number]): Assignment => ({
  id: a.id,
  startupId: a.startup_id,
  status: a.status,
  closure: a.closure ?? undefined,
  closeReason: a.close_reason ?? undefined,
  assignedAt: toMs(a.assigned_at),
  endedAt: a.ended_at ? toMs(a.ended_at) : undefined,
  goal: a.goal ?? "",
  detail: a.detail ?? "",
  focus: a.focus,
});

function toSession(s: Rows["sessions"][number], rows: Rows): MentorSession {
  const note = rows.notes.find((n) => n.session_id === s.id);
  const rating = rows.ratings.find((r) => r.session_id === s.id);
  const change = rows.requests.find((r) => r.type === "reschedule_cancel" && r.status === "pending" && r.session_id === s.id);
  const details = change?.payload as ChangeDetails | undefined;
  return {
    id: s.id,
    startupId: s.startup_id,
    topic: s.topic,
    start: toMs(s.starts_at),
    minutes: s.duration_minutes,
    link: s.meeting_link,
    linkAdded: s.link_added,
    notes: note !== undefined,
    notesSavedAt: note ? toMs(note.saved_at) : undefined,
    cancelled: s.status === "cancelled" ? { at: toMs(s.cancelled_at), reason: s.cancel_reason ?? "" } : undefined,
    mentorFeedback: rating ? { rating: rating.rating, comment: rating.comment, at: toMs(rating.updated_at) } : undefined,
    request: change && details ? { type: details.kind, reason: details.reason, note: details.note, at: toMs(change.created_at) } : undefined,
  };
}

/** The newest offer per startup. An assigned startup is shown as assigned, and a withdrawn offer is not shown at all. */
function toInterests(rows: Rows): Interest[] {
  const newest = new Map<string, Interest>();
  for (const r of rows.requests) {
    if (r.type !== "offer_to_mentor" || !r.startup_id || newest.has(r.startup_id)) continue;
    const details = r.payload as OfferDetails;
    newest.set(r.startup_id, {
      startupId: r.startup_id,
      status: r.status === "pending" ? "sent" : "declined",
      at: toMs(r.created_at),
      focus: details.focus,
      note: details.note || undefined,
      reviewedAt: r.decided_at ? toMs(r.decided_at) : undefined,
      // AmpliNxt's reason and its note ("Other" says nothing without the note).
      reason: [r.reason, r.note].filter(Boolean).join(". ") || undefined,
    });
  }
  return [...newest.values()];
}

function toDirectory(rows: Rows): DirectoryStartup[] {
  const mine = new Set(rows.mentor.domains as string[]);
  return rows.startups.map((s) => ({
    ...toStartup(s),
    summary: s.solution ?? "",
    domains: ((s.domains ?? []) as string[]).map((d) => label(DOMAINS, d)),
    match: ((s.domains ?? []) as string[]).some((d) => mine.has(d)),
    addedAt: toMs(s.added_at),
    problem: s.problem ?? "",
    solution: s.solution ?? "",
    customers: s.customer ?? "",
  }));
}

/** Everything the Mentor pages show. */
export const getMentorData = cache(async (): Promise<MentorData> => {
  const rows = await loadRows();
  return {
    now: Date.now(),
    startups: rows.startups.filter((s) => s.assigned).map(toStartup),
    assignments: rows.assignments.map(toAssignment),
    sessions: rows.sessions.map((s) => toSession(s, rows)),
    directory: toDirectory(rows),
    interests: toInterests(rows),
    capacity: rows.mentor.capacity,
  };
});

/** One assignment with its startup's profile and this mentor's sessions in it. Null when the id is not one of theirs. */
export async function getMentorRequest(id: string): Promise<RequestDetail | null> {
  if (!isId(id)) return null;
  const rows = await loadRows();
  const assignment = rows.assignments.find((a) => a.id === id);
  const startup = rows.startups.find((s) => s.id === assignment?.startup_id);
  if (!assignment || !startup) return null;

  // Returns nothing when there is no deck or the assignment has ended.
  const { data: deck, error } = await (await createClient()).rpc("my_startup_deck", { p_assignment_id: id }).maybeSingle<{ file_name: string; size_bytes: number; uploaded_at: string }>();
  if (error) throw error;

  return {
    now: Date.now(),
    assignment: toAssignment(assignment),
    startup: toStartup(startup),
    status: assignment.status,
    sessions: rows.sessions.filter((s) => s.assignment_id === id).map((s) => toSession(s, rows)),
    profile: {
      problem: startup.problem ?? "",
      solution: startup.solution ?? "",
      customers: startup.customer ?? "",
      traction: startup.traction ?? "",
      founders: startup.founders,
      deck: deck ? { file: deck.file_name, size: deck.size_bytes, updatedAt: toMs(deck.uploaded_at) } : null,
    },
  };
}

/** One session of this mentor with its notes. Null when the id is not theirs. */
export async function getMentorSession(id: string): Promise<SessionDetail | null> {
  if (!isId(id)) return null;
  const rows = await loadRows();
  const session = rows.sessions.find((s) => s.id === id);
  const startup = rows.startups.find((s) => s.id === session?.startup_id);
  if (!session || !startup) return null;
  const { data: notes, error } = await (await createClient()).from("session_notes").select("notes_html").eq("session_id", id).maybeSingle();
  if (error) throw error;
  return { now: Date.now(), session: { ...toSession(session, rows), notesHtml: notes?.notes_html }, startup: toStartup(startup), assignmentId: session.assignment_id };
}

/** A startup of the directory with everything its profile page needs. Null when it is not in the directory. */
export async function getDirectoryStartup(id: string): Promise<{ data: MentorData; startup: DirectoryStartup } | null> {
  const data = await getMentorData();
  const startup = data.directory.find((s) => s.id === id);
  return startup ? { data, startup } : null;
}

/** What the "association ended" page shows: the end date and how much is in the archive. */
export async function getEndedAssociation(): Promise<EndedAssociation> {
  const rows = await loadRows();
  const now = Date.now();
  return {
    endedAt: toMs(rows.mentor.term_end),
    pastStartups: new Set(rows.assignments.map((a) => a.startup_id)).size,
    pastSessions: rows.sessions.filter((s) => s.status !== "cancelled" && toMs(s.starts_at) + s.duration_minutes * 60_000 <= now).length,
  };
}
