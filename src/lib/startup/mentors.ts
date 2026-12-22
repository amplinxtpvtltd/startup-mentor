/**
 * Mentors of the Startup portal (Startup PRD S-13 to S-15): the mentor directory and the
 * startup's connections with mentors.
 *
 * Connection rule (PRD §3.1, decided 11 Dec 2026): a startup never asks for a mentor to be
 * assigned. It only requests SESSIONS. When AmpliNxt accepts the first session, the mentor is
 * assigned and shows under "My mentors" as "Connected since <date>". Mentors' email and phone
 * are never shown.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getMentors: approved mentors from `mentors` through the view that leaves out contact details (RLS, System
 *    Design §6) and this startup's rows of `mentor_assignments` (the connections).
 *  - The filter lists (expertise, domains) are managed by AmpliNxt admins.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
// PROTOTYPE ONLY – remove before release: fake data used until Supabase is connected.
import { buildDemoMentorProfile, buildDemoMentors } from "@/demo/startup/mentorsData";
import type { Mentor, MentorRequest } from "./mentorTypes";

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
  return buildDemoMentors(Date.now()); // PROTOTYPE ONLY – remove before release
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
  return buildDemoMentorProfile(id, Date.now()); // PROTOTYPE ONLY – remove before release
}
