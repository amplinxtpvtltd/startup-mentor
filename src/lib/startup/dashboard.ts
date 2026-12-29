/**
 * Data of the Startup dashboard (Startup PRD S-09) and the functions that fetch it.
 *
 * The dashboard has two views, chosen by the startup's access state:
 *  - review     (SUBMITTED / UNDER_REVIEW / SHORTLISTED): status tracker, next action, notifications
 *  - onboarded  (SELECTED / ONBOARDED): onboarding card, summary numbers, upcoming sessions
 *
 * Connected (Supabase, server side; RLS limits every query to the signed-in startup's own rows):
 *  - getReviewDashboard: `startups` (reference id, dates) + `my_selection_rounds` (Primary Round).
 *  - getOnboardedDashboard: counts from `mentor_assignments`, `requests`, `startup_sessions`,
 *    `my_investor_meetings`; the next boot camp / mentoring sessions; onboarding progress from
 *    `onboarding_documents`.
 *
 * Server only: browser components may import TYPES from here, never functions. Actions the
 * browser calls are in `dashboardActions.ts`.
 */
import { createClient } from "@/lib/supabase/server";
import { startupRoutes } from "@/lib/portal/routes";
import { toMs as ms } from "@/lib/supabase/values";
import type { OnboardingProgress } from "./onboarding";
import { toOnboardingProgress } from "./onboarding.data";

/** How many upcoming sessions the dashboard lists. */
const UPCOMING_LIMIT = 4;

/** Data of the "under review" view. All times are milliseconds (UTC). */
export interface ReviewDashboard {
  /** When the server prepared this data. Relative texts ("In 3 days") are worked out from it, so server and browser agree. */
  preparedAt: number;
  refId: string;
  /** When the account was registered. */
  registered: number;
  /** When the application was submitted. */
  submitted: number;
  /** Start of the next selection round (Primary Round). */
  round: number | null;
  /** True once the startup confirmed it will attend. */
  attendanceConfirmed: boolean;
  /** What AmpliNxt still needs. Set only while documents are requested. */
  documentsNote: string | null;
}

/** One upcoming boot camp or mentoring session. */
export interface DashboardSession {
  id: string;
  type: "bootcamp" | "mentoring";
  title: string;
  /** "Speaker: Meera Iyer" or "With Rahul Desai". */
  who: string;
  at: number;
  status: string;
  /** Page that shows the session. */
  href: string;
}

/** Data of the "onboarded" view. */
export interface OnboardedDashboard {
  /** When the server prepared this data. */
  preparedAt: number;
  stats: {
    mentorsConnected: number;
    /** Session requests still waiting for AmpliNxt. */
    pendingRequests: number;
    sessionsCompleted: number;
    investorMeetings: number;
  };
  sessions: DashboardSession[];
  /** Progress of the onboarding documents, shown in the onboarding card (same shape the Onboarding page reads). */
  onboarding: OnboardingProgress;
}

/** Data of the "under review" view, for the signed-in startup. */
export async function getReviewDashboard(): Promise<ReviewDashboard> {
  const supabase = await createClient();
  const preparedAt = Date.now();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("not_signed_in"); // the layout already redirects; this is a safety net

  // The reads do not depend on each other, so they run together.
  const [profile, startup, round, application] = await Promise.all([
    supabase.from("profiles").select("created_at").eq("id", user.id).single(),
    supabase.from("startups").select("ref_id, submitted_at").eq("owner_id", user.id).single(),
    supabase
      .from("my_selection_rounds")
      .select("starts_at, attendance_confirmed_at")
      .eq("round", "primary")
      .order("starts_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    // The newest application (a startup may apply again to a later cohort).
    supabase.from("applications").select("status, documents_note").order("submitted_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (application.error) throw application.error;
  if (profile.error) throw profile.error;
  if (startup.error) throw startup.error;
  if (round.error) throw round.error;

  return {
    preparedAt,
    refId: startup.data.ref_id ?? "",
    registered: ms(profile.data.created_at),
    submitted: ms(startup.data.submitted_at),
    round: round.data?.starts_at ? ms(round.data.starts_at) : null,
    attendanceConfirmed: Boolean(round.data?.attendance_confirmed_at),
    documentsNote: application.data?.status === "documents_requested" ? application.data.documents_note : null,
  };
}

/** Data of the "onboarded" view, for the signed-in startup. */
export async function getOnboardedDashboard(): Promise<OnboardedDashboard> {
  const supabase = await createClient();
  const preparedAt = Date.now();
  const nowIso = new Date(preparedAt).toISOString();

  // Counts use `head: true`: only the number comes back, no rows.
  const [assignments, pending, completed, meetings, mentoring, bootcamp, documents] = await Promise.all([
    // Mentors connected = open assignments.
    supabase.from("mentor_assignments").select("id", { count: "exact", head: true }).neq("status", "ended"),
    // Session requests still waiting for AmpliNxt (RLS: only requests this person sent).
    supabase.from("requests").select("id", { count: "exact", head: true }).eq("type", "session").eq("status", "pending"),
    supabase.from("startup_sessions").select("id", { count: "exact", head: true }).eq("status", "completed"),
    supabase.from("my_investor_meetings").select("id", { count: "exact", head: true }),
    // Next mentoring sessions.
    supabase
      .from("startup_sessions")
      .select("id, mentor_id, topic, starts_at")
      .eq("status", "scheduled")
      .gte("starts_at", nowIso)
      .order("starts_at")
      .limit(UPCOMING_LIMIT),
    // Next boot camp sessions the startup registered for.
    supabase
      .from("my_bootcamp_sessions")
      .select("id, title, speaker, starts_at")
      .eq("my_status", "registered")
      .gte("starts_at", nowIso)
      .order("starts_at")
      .limit(UPCOMING_LIMIT),
    supabase.from("onboarding_documents").select("kind, file_name, size_bytes, status, reject_reason, submitted_at"),
  ]);
  for (const result of [assignments, pending, completed, meetings, mentoring, bootcamp, documents]) {
    if (result.error) throw result.error;
  }

  // Mentor names for the mentoring sessions (contact-free directory view).
  const mentorIds = [...new Set((mentoring.data ?? []).map((s) => s.mentor_id))];
  const names = new Map<string, string>();
  if (mentorIds.length > 0) {
    const { data, error } = await supabase.from("mentor_directory").select("id, name").in("id", mentorIds);
    if (error) throw error;
    for (const m of data ?? []) names.set(m.id, m.name);
  }

  // Both kinds in one list, soonest first, cut to the limit.
  const sessions: DashboardSession[] = [
    ...(mentoring.data ?? []).map((s) => ({
      id: s.id,
      type: "mentoring" as const,
      title: s.topic,
      who: names.has(s.mentor_id) ? `With ${names.get(s.mentor_id)}` : "Mentoring session",
      at: ms(s.starts_at),
      status: "Confirmed",
      href: startupRoutes.sessions,
    })),
    ...(bootcamp.data ?? []).map((b) => ({
      id: b.id,
      type: "bootcamp" as const,
      title: b.title,
      who: `Speaker: ${b.speaker}`,
      at: ms(b.starts_at),
      status: "Registered",
      href: startupRoutes.bootCamp,
    })),
  ]
    .sort((a, b) => a.at - b.at)
    .slice(0, UPCOMING_LIMIT);

  return {
    preparedAt,
    stats: {
      mentorsConnected: assignments.count ?? 0,
      pendingRequests: pending.count ?? 0,
      sessionsCompleted: completed.count ?? 0,
      investorMeetings: meetings.count ?? 0,
    },
    sessions,
    onboarding: toOnboardingProgress(documents.data ?? []),
  };
}
