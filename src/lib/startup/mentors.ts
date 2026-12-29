/**
 * Mentors of the Startup portal (Startup PRD S-13 to S-15): the mentor directory and the
 * startup's connections with mentors.
 *
 * Connection rule (PRD §3.1, decided 11 Dec 2026): a startup never asks for a mentor to be
 * assigned. It only requests SESSIONS. When AmpliNxt accepts the first session, the mentor is
 * assigned and shows under "My mentors" as "Connected since <date>". Mentors' email and phone
 * are never shown.
 *
 * Connected (Supabase, server side):
 *  - Mentors come from the view `mentor_directory`: active mentors only, no email or phone
 *    (System Design §6). The view returns rows only to an ONBOARDED startup (or an admin).
 *  - Connections are this startup's open rows of `mentor_assignments` (RLS: own rows only).
 *
 * ---- Still to do ----
 *  - The filter lists (expertise, domains) should come from the lists AmpliNxt admins manage.
 *    Until those exist, they are built from the values the listed mentors actually have.
 *  - "Recommended" order: no ranking rule yet, so mentors are listed by name.
 *  - The agreement terms should be set by AmpliNxt per mentor (no table yet).
 */
import { createClient } from "@/lib/supabase/server";
import { DOMAINS } from "./options";
import type { EngagementModel, Mentor, MentorRequest } from "./mentorTypes";

/** Mentorship agreement terms shown on every mentor profile (Startup PRD S-14, copy from the prototype). */
const AGREEMENT_TERMS = [
  "Sessions are advisory only, not formal consulting or legal sign-off.",
  "Share your questions and any material before each session.",
  "Information shared in sessions is kept confidential by both sides.",
  "Give at least 24 hours notice to reschedule a session.",
];

/** The last line of the terms, one per engagement model. */
const MODEL_TERM: Record<EngagementModel, string> = {
  probono: "No fee: this mentor offers time free to onboarded startups.",
  paid: "Fees are agreed with the mentor before the first session.",
  equity: "Any equity arrangement is agreed separately and needs AmpliNxt approval.",
};

/** Columns read from `mentor_directory` (the view has no contact columns at all). */
const DIRECTORY_COLUMNS = "id, name, title, years, expertise, domains, model, hours, bio, skills";

/** One row of `mentor_directory`. Text columns can be empty for a field the mentor left out. */
interface DirectoryRow {
  id: string;
  name: string;
  title: string | null;
  years: number | null;
  expertise: string[] | null;
  domains: string[] | null;
  model: string;
  hours: number | null;
  bio: string | null;
  skills: string[] | null;
}

/** Turns a view row into the shape the screens use. An unknown model key falls back to pro bono. */
function toMentor(row: DirectoryRow): Mentor {
  const model: EngagementModel = row.model === "paid" || row.model === "equity" ? row.model : "probono";
  return {
    id: row.id,
    name: row.name,
    title: row.title ?? "",
    years: row.years ?? 0,
    expertise: row.expertise ?? [],
    // Domains are stored as keys ("laser-scanning"); show their labels ("3D Laser Scanning").
    domains: (row.domains ?? []).map((key) => DOMAINS[key as keyof typeof DOMAINS] ?? key),
    model,
    hours: row.hours ?? 0,
    bio: row.bio ?? "",
    skills: row.skills ?? [],
  };
}

/** Accepts only a well-formed id, so a hand-typed address never reaches the database as a bad query. */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** This startup's open connections, by mentor id. */
async function loadConnections(
  supabase: Awaited<ReturnType<typeof createClient>>,
  mentorId?: string,
): Promise<Record<string, MentorRequest>> {
  let query = supabase.from("mentor_assignments").select("mentor_id, goal, focus, assigned_at").neq("status", "ended");
  if (mentorId) query = query.eq("mentor_id", mentorId);
  const { data, error } = await query;
  if (error) throw error;

  const connections: Record<string, MentorRequest> = {};
  for (const a of data ?? []) {
    connections[a.mentor_id] = {
      status: "accepted",
      // The one-line goal, else the focus areas.
      focus: a.goal ?? (a.focus ?? []).join(", "),
      sentAt: String(a.assigned_at).slice(0, 10), // ISO date text "2026-12-28"
    };
  }
  return connections;
}

export interface MentorsData {
  /** When the server prepared this data (milliseconds, UTC). */
  preparedAt: number;
  /** The directory, in the "Recommended" order. */
  mentors: Mentor[];
  expertise: string[];
  domains: string[];
  /** Mentors this startup is connected to, by mentor id. */
  connections: Record<string, MentorRequest>;
}

export async function getMentors(): Promise<MentorsData> {
  const supabase = await createClient();
  const preparedAt = Date.now();

  const [directory, connections] = await Promise.all([
    supabase.from("mentor_directory").select(DIRECTORY_COLUMNS).order("name"),
    loadConnections(supabase),
  ]);
  if (directory.error) throw directory.error;

  const mentors = ((directory.data ?? []) as DirectoryRow[]).map(toMentor);

  // Filter choices: every value the listed mentors have, sorted (see "Still to do").
  const sorted = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));
  return {
    preparedAt,
    mentors,
    expertise: sorted(mentors.flatMap((m) => m.expertise)),
    domains: sorted(mentors.flatMap((m) => m.domains)),
    connections,
  };
}

/** One mentor's profile page (Startup PRD S-14). */
export interface MentorProfileData {
  /** When the server prepared this data (milliseconds, UTC). */
  preparedAt: number;
  mentor: Mentor;
  /** The mentorship agreement terms, ending with the line for this mentor's engagement model. */
  terms: string[];
  /** Set when AmpliNxt already connected this startup to the mentor. */
  connection: MentorRequest | undefined;
}

/** Returns the profile, or null when there is no such mentor (the page then shows "Mentor not found"). */
export async function getMentorProfile(id: string): Promise<MentorProfileData | null> {
  if (!UUID_PATTERN.test(id)) return null;

  const supabase = await createClient();
  const preparedAt = Date.now();

  const [row, connections] = await Promise.all([
    supabase.from("mentor_directory").select(DIRECTORY_COLUMNS).eq("id", id).maybeSingle(),
    loadConnections(supabase, id),
  ]);
  if (row.error) throw row.error;
  if (!row.data) return null; // not active, or not visible to this startup

  const mentor = toMentor(row.data as DirectoryRow);
  return {
    preparedAt,
    mentor,
    terms: [...AGREEMENT_TERMS, MODEL_TERM[mentor.model]],
    connection: connections[id],
  };
}
