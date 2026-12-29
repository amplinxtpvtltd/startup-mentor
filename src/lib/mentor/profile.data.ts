/**
 * Loads the mentor's profile page (Mentor PRD M-26) on the server, as the signed-in mentor.
 */
import { createClient } from "@/lib/supabase/server";
import { toMs } from "@/lib/supabase/values";
import { getMentorAccount } from "./guard";
import { formatPhone } from "./onboarding.data";
import type { PendingChanges, ProfileData } from "./profile";

/** "17:00:00" from the database becomes "17:00" (what a time box needs). */
const clock = (value: string | null) => (value ?? "").slice(0, 5);

export async function getMentorProfile(): Promise<ProfileData> {
  const { userId, profile } = await getMentorAccount();
  const supabase = await createClient();
  const [mentor, waiting, signup] = await Promise.all([
    supabase
      .from("mentors")
      .select("city, state, linkedin, designation, organisation, experience, bio, domains, other_domains, skills, stages, engagement_model, engagement_note, hours_per_month, capacity, available_days, available_from, available_to")
      .eq("profile_id", userId)
      .single(),
    supabase.from("requests").select("payload, created_at").eq("type", "profile_change").eq("status", "pending"),
    supabase.from("signup_details").select("method").eq("profile_id", userId).maybeSingle(),
  ]);
  if (mentor.error) throw mentor.error;
  if (waiting.error) throw waiting.error;
  if (signup.error) throw signup.error;
  const m = mentor.data;

  // At most one waiting request per field (the database makes sure).
  const pending: PendingChanges = {};
  for (const request of waiting.data) {
    const p = request.payload as Record<string, string | null>;
    const at = toMs(request.created_at);
    if (p.key === "organisation") pending.organisation = { from: p.from ?? "", to: p.to ?? "", at };
    if (p.key === "model") pending.model = { from: p.from ?? "", to: p.to ?? "", fromNote: p.fromNote ?? "", toNote: p.toNote ?? "", at };
  }

  return {
    now: Date.now(),
    profile: {
      fullName: profile.full_name,
      city: m.city ?? "",
      state: m.state ?? "",
      linkedin: m.linkedin ?? "",
      designation: m.designation ?? "",
      organisation: m.organisation ?? "",
      experience: m.experience ?? "",
      bio: m.bio ?? "",
      domains: (m.domains as string[]).filter((d) => d !== "other"), // "other" is only the tick box of onboarding
      otherDomains: m.other_domains,
      skills: m.skills,
      stages: m.stages,
      model: m.engagement_model,
      note: m.engagement_note ?? "",
      hours: m.hours_per_month,
      startups: m.capacity,
      days: m.available_days,
      from: clock(m.available_from),
      to: clock(m.available_to),
    },
    contact: {
      email: profile.email,
      phone: formatPhone(profile.phone),
      phoneVerified: profile.phone !== null && profile.phone_verified_at !== null,
      signInMethod: signup.data?.method === "google" ? "google" : "password",
    },
    pending,
  };
}
