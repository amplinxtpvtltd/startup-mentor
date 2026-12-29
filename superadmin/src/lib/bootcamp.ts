/**
 * Boot Camp (SA-15, Superadmin PRD §6.5) — API seam. Server-only: import types only from client files.
 *
 * Flow: create a session (topic, speaker, date, time, seats, optional link) → publish to onboarded startups →
 * startups register → mark attendance once the session has started.
 *
 * Data: `bootcamp_sessions` and `bootcamp_registrations`, through database functions that allow the Super
 * Admin only and write the audit row. Publishing adds a bell notification for every onboarded startup in the
 * same transaction; the emails go out afterwards from this server. A failed email is in `email_log` and
 * raises the Dashboard alert; it never undoes the publish. The meeting link is never emailed: startups see
 * it in the portal from 15 minutes before the start.
 */
import { after } from "next/server";
import { formatDayDate, formatTime } from "@/lib/datetime";
import { sendMail } from "@/lib/server/mailer";
import { requiredSetting } from "@/lib/supabase/env";
import { must, toMs } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

/** Session lengths offered in the Create session pop-up (minutes). */
export type BootcampDuration = 30 | 45 | 60 | 90;

/** One Boot Camp session as the list shows it. Times are ms (UTC); shown in IST. */
export interface BootcampSession {
  id: string;
  topic: string;
  startsAt: number;
  durationMinutes: BootcampDuration;
  /** Seats: the database stops registrations when they are taken. */
  capacity: number;
  /** Optional (PRD §3): AmpliNxt may send the link outside the portal. */
  meetingLink: string | null;
  /** false = Draft (startups cannot see it). */
  published: boolean;
  /** Startups holding a seat (the waitlist is not counted). */
  registeredCount: number;
}

/** One startup registered for a session (attendance page). */
export interface BootcampRegistration {
  startupId: string;
  startupName: string;
  /** Primary contact's name, shown as "Startup (founder)". */
  founderName: string;
  registeredAt: number;
  attended: boolean;
}

/** One session with its registrations (attendance page). */
export interface BootcampSessionDetail extends BootcampSession {
  registrations: BootcampRegistration[];
}

/** What the Create session pop-up sends, after the server has checked it. */
export interface NewBootcampSession {
  topic: string;
  /** Shown to startups; null = "Speaker to be announced". */
  speakerName: string | null;
  speakerRole: string | null;
  startsAt: number;
  durationMinutes: BootcampDuration;
  capacity: number;
  meetingLink: string | null;
  published: boolean;
}

/** Result of "Publish": done, or why not. */
export type PublishOutcome = "ok" | "not_found" | "already_published" | "already_started";
/** Result of "Save attendance": done, or why not (then nothing was saved). */
export type AttendanceOutcome = "ok" | "not_found" | "not_started" | "not_registered";

/** All sessions, newest start first. */
export async function listBootcampSessions(): Promise<BootcampSession[]> {
  const rows = must("admin_list_bootcamp_sessions", await (await createClient()).rpc("admin_list_bootcamp_sessions")) as {
    id: string; topic: string; starts_at: string; duration_minutes: BootcampDuration; capacity: number;
    meeting_link: string | null; published: boolean; registered: number;
  }[];
  return rows.map((r) => ({
    id: r.id, topic: r.topic, startsAt: toMs(r.starts_at), durationMinutes: r.duration_minutes, capacity: r.capacity,
    meetingLink: r.meeting_link, published: r.published, registeredCount: r.registered,
  }));
}

/** One session with its registered startups, or null when the id is unknown. */
export async function getBootcampSession(id: string): Promise<BootcampSessionDetail | null> {
  if (!isUuid(id)) return null;
  // The list is short (one row per workshop), so one function serves both pages.
  const session = (await listBootcampSessions()).find((s) => s.id === id);
  if (!session) return null;
  const rows = must("admin_bootcamp_registrations", await (await createClient()).rpc("admin_bootcamp_registrations", { p_session_id: id })) as {
    startup_id: string; startup_name: string; founder_name: string; registered_at: string; attended: boolean;
  }[];
  return {
    ...session,
    registrations: rows.map((r) => ({
      startupId: r.startup_id, startupName: r.startup_name, founderName: r.founder_name, registeredAt: toMs(r.registered_at), attended: r.attended,
    })),
  };
}

/**
 * Address of the startups' Boot Camp page. Read it BEFORE the session is saved: a missing setting must stop
 * the action first. After saving, the admin would see an error, try again and create the session twice.
 */
const bootCampUrl = () => `${requiredSetting("PORTAL_SITE_URL")}/startup/boot-camp`;

/** Emails "new session" to the onboarded startups after the page has answered, five at a time. */
function emailStartups(emails: string[], href: string, session: { topic: string; startsAt: number; durationMinutes: number }): void {
  if (emails.length === 0) return;
  after(async () => {
    for (let i = 0; i < emails.length; i += 5) {
      await Promise.all(emails.slice(i, i + 5).map((to) => sendMail({
        template: "bootcamp_published",
        to,
        subject: `New Boot Camp session: ${session.topic}`,
        lines: [
          `A new Boot Camp session is open for registration: ${session.topic}.`,
          `${formatDayDate(session.startsAt)}, ${formatTime(session.startsAt)} IST, ${session.durationMinutes} minutes, online.`,
          "Seats are limited. Register in the portal to take one.",
        ],
        button: { label: "Open Boot Camp", href },
      })));
    }
  });
}

/** Creates a session (Draft or Published). Returns the new id. */
export async function createBootcampSession(input: NewBootcampSession): Promise<{ id: string }> {
  const href = input.published ? bootCampUrl() : ""; // a draft sends no email
  const created = must("admin_create_bootcamp_session", await (await createClient()).rpc("admin_create_bootcamp_session", {
    p_topic: input.topic, p_speaker_name: input.speakerName, p_speaker_role: input.speakerRole,
    p_starts_at: new Date(input.startsAt).toISOString(), p_duration: input.durationMinutes, p_capacity: input.capacity,
    p_meeting_link: input.meetingLink, p_published: input.published,
  })) as { id: string; emails: string[] };
  emailStartups(created.emails, href, input);
  return { id: created.id };
}

/** Publishes a draft to Onboarded startups. */
export async function publishBootcampSession(id: string): Promise<PublishOutcome> {
  if (!isUuid(id)) return "not_found";
  const href = bootCampUrl();
  const done = must("admin_publish_bootcamp_session", await (await createClient()).rpc("admin_publish_bootcamp_session", { p_session_id: id })) as
    | { outcome: "ok"; topic: string; starts_at: string; duration_minutes: number; emails: string[] }
    | { outcome: Exclude<PublishOutcome, "ok"> };
  if (done.outcome === "ok") emailStartups(done.emails, href, { topic: done.topic, startsAt: toMs(done.starts_at), durationMinutes: done.duration_minutes });
  return done.outcome;
}

/** Saves the Attended ticks of one session (full list, not a diff). */
export async function saveBootcampAttendance(
  sessionId: string,
  attendance: ReadonlyArray<{ startupId: string; attended: boolean }>,
): Promise<AttendanceOutcome> {
  if (!isUuid(sessionId)) return "not_found";
  return must("admin_save_bootcamp_attendance", await (await createClient()).rpc("admin_save_bootcamp_attendance", {
    p_session_id: sessionId,
    p_startup_ids: attendance.map((a) => a.startupId),
    p_attended: attendance.map((a) => a.attended),
  })) as AttendanceOutcome;
}
