/**
 * Functions the Mentor pages call to load data (Mentor PRD §3).
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - Load only the rows of the signed-in mentor (`mentor_assignments`, `sessions`, `interests`,
 *    `startups` summaries). Row-level security limits every query to this mentor.
 *  - Never return a startup's contact details to a mentor (PRD §3.1).
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
import { DAY, istAt } from "@/lib/datetime";
import type { RequestDetail } from "@/lib/mentor/request";
import type { MentorSession, MentorStartup } from "@/lib/mentor/types";
import type { MentorData } from "@/lib/mentor/types";
// PROTOTYPE ONLY – remove before release: fake data used until Supabase is connected.
import { buildMentorDemo, type MentorDemoFlag } from "@/demo/mentor/demoData";

/**
 * Loads everything the Mentor pages show.
 * `demo` is the prototype's `?demo=` switch ("no-link", "term-ending", "empty"); production has no such parameter.
 */
export async function getMentorData(demo?: string): Promise<MentorData> {
  const flag: MentorDemoFlag = demo === "no-link" || demo === "term-ending" || demo === "empty" ? demo : undefined; // PROTOTYPE ONLY – remove before release
  return buildMentorDemo(Date.now(), flag); // PROTOTYPE ONLY – remove before release
}

/**
 * Loads one assignment with its startup profile and this mentor's sessions with it.
 * Returns null when the id is not one of this mentor's assignments (a bad or old link).
 * `demo` "withdrawn" is the prototype's switch for the withdrawn screen (PROTOTYPE ONLY – remove before release).
 */
export async function getMentorRequest(id: string, demo?: string): Promise<RequestDetail | null> {
  const data = await getMentorData(demo);
  const assignment = data.assignments.find((a) => a.id === id);
  const startup = assignment && data.startups.find((s) => s.id === assignment.startupId);
  const profile = startup && data.profiles[startup.id];
  if (!assignment || !startup || !profile) return null;
  const withdrawn = demo === "withdrawn"; // PROTOTYPE ONLY – remove before release
  return {
    now: data.now,
    assignment,
    startup,
    profile,
    sessions: data.sessions.filter((s) => s.startupId === startup.id),
    status: withdrawn ? "withdrawn" : assignment.status,
    withdrawnAt: withdrawn ? data.now - 2 * DAY : undefined,
  };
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
export async function getMentorSession(id: string, demo?: string): Promise<SessionDetail | null> {
  const data = await getMentorData(demo);
  const session = data.sessions.find((s) => s.id === id);
  const startup = session && data.startups.find((s) => s.id === session.startupId);
  if (!session || !startup) return null;
  return { now: data.now, session, startup, assignmentId: data.assignments.find((a) => a.startupId === startup.id)?.id ?? null };
}

/** A startup of the directory with everything its profile page needs. Null when the id is not in the directory. */
export async function getDirectoryStartup(id: string, demo?: string): Promise<{ data: MentorData; startup: MentorData["directory"][number] } | null> {
  const data = await getMentorData(demo);
  const startup = data.directory.find((s) => s.id === id);
  return startup ? { data, startup } : null;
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

export async function getEndedAssociation(demo?: string): Promise<EndedAssociation> {
  const data = await getMentorData(demo);
  return {
    endedAt: istAt(-5, 0, 0, data.now), // PROTOTYPE ONLY – remove before release: the demo association ended 5 days ago
    pastStartups: data.assignments.length,
    pastSessions: data.sessions.filter((s) => s.start < data.now && !s.cancelled).length,
  };
}
