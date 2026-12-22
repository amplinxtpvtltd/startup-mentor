/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake profile data for the Mentor Profile page (ported from code/mentor/profile.html), and the
 * browser storage that stands in for the server:
 *   "aeco.mentor.profile"         the live profile (what startups see)
 *   "aeco.mentor.profile.pending" changes waiting for AmpliNxt: { organisation?, model? }
 * The Profile page starts from what was typed in the onboarding steps (drafts) when nothing was saved yet.
 * Production keeps all of this on the server.
 */
import type { MentorProfile, PendingChanges, ProfileData, ProfileDraft, SaveOutcome } from "@/lib/mentor/profile";
import { modelOf } from "@/lib/mentor/profile";
import { readStored, writeStored } from "@/lib/storage";
import { MENTOR_KEYS } from "./mentorStore";

export const PENDING_KEY = "mentor.profile.pending";

/** Keys of the onboarding drafts the profile can start from. */
const ONBOARDING = "mentor.onboarding.";

const DEMO_PROFILE: MentorProfile = {
  fullName: "Anil Mehta",
  city: "Pune",
  state: "Maharashtra",
  linkedin: "https://www.linkedin.com/in/example-anil",
  designation: "Director",
  organisation: "Precast Solutions",
  experience: "15-20",
  bio: "18 years in precast construction and site operations. I help early teams plan pilots with builders and set up safe, repeatable site processes.",
  domains: ["modular-prefab", "ai-site-inspection", "safety-telematics"],
  otherDomains: [],
  skills: ["Go-to-market", "Pilot projects", "Operations", "Pricing"],
  stages: ["mvp", "early-revenue"],
  model: "pro-bono",
  note: "",
  hours: 6,
  startups: 4,
  days: ["tue", "thu"],
  from: "17:00",
  to: "19:00",
};

const DEMO_CONTACT = { email: "anil.mehta@example.com", phone: "+91 98765 43210" };

/** What the server would send: the demo profile and, on a first visit, one waiting request so the amber banner is visible. */
export function demoLoadProfile(now: number = Date.now()): ProfileData {
  return {
    now,
    profile: DEMO_PROFILE,
    contact: DEMO_CONTACT,
    pending: { model: { from: "pro-bono", to: "paid", fromNote: "", toNote: "₹5,000 per session, billed monthly to the startup.", at: now - 14 * 60_000 } },
  };
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const list = (value: unknown, max: number) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string").slice(0, max) : []);

/**
 * Browser only. Applies what this browser saved: the saved profile, else the onboarding drafts (steps 1 to 3)
 * on top of the demo values. The pending changes come from storage, else the demo's first-visit request.
 */
export function demoApplyStored(data: ProfileData): ProfileData {
  const saved = readStored<MentorProfile | null>(MENTOR_KEYS.profile, null);
  let profile = data.profile;
  if (saved) profile = saved;
  else {
    const s1 = readStored<Record<string, unknown>>(`${ONBOARDING}step1`, {});
    const s2 = readStored<Record<string, unknown>>(`${ONBOARDING}step2`, {});
    const s3 = readStored<Record<string, unknown>>(`${ONBOARDING}step3`, {});
    const domains = list(s3.domains, 8).filter((d) => d !== "other");
    const skills = list(s3.skills, 15);
    profile = {
      ...data.profile,
      fullName: text(s1.fullName) || data.profile.fullName,
      city: text(s1.city) || data.profile.city,
      state: text(s1.state) || data.profile.state,
      linkedin: typeof s1.linkedin === "string" ? text(s1.linkedin) : data.profile.linkedin,
      designation: text(s2.designation) || data.profile.designation,
      organisation: text(s2.organisation) || data.profile.organisation,
      experience: text(s2.experience) || data.profile.experience,
      bio: text(s2.bio) || data.profile.bio,
      domains: domains.length ? domains : data.profile.domains,
      otherDomains: list(s3.otherDomains, 5),
      skills: skills.length ? skills : data.profile.skills,
      stages: Array.isArray(s3.stages) ? list(s3.stages, 5) : data.profile.stages,
    };
  }
  const storedPending = readStored<PendingChanges | null>(PENDING_KEY, null);
  // A first visit starts with one waiting request (Pro bono to Paid), only when the model is still Pro bono.
  const pending = storedPending && typeof storedPending === "object" ? storedPending : profile.model === "pro-bono" ? data.pending : {};
  return { ...data, profile, pending };
}

/**
 * Saves the profile. Instant fields go live. Organisation and engagement model (with note) changes become approval
 * requests; choosing the current value again withdraws the request.
 */
export function demoSaveProfile(draft: ProfileDraft, current: MentorProfile, pending: PendingChanges): { profile: MentorProfile; pending: PendingChanges; outcome: SaveOutcome } {
  const now = Date.now();
  const next: PendingChanges = { ...pending };
  const asked: string[] = [];

  if (draft.organisation !== current.organisation) {
    const same = next.organisation?.to === draft.organisation;
    if (!same) asked.push("organisation");
    next.organisation = { from: current.organisation, to: draft.organisation, at: same && next.organisation ? next.organisation.at : now };
  } else delete next.organisation;

  if (draft.model !== current.model || draft.note !== (current.note || "")) {
    const same = next.model?.to === draft.model && next.model.toNote === draft.note;
    if (!same) asked.push("engagement model");
    next.model = { from: current.model, to: draft.model, fromNote: current.note || "", toNote: draft.note, at: same && next.model ? next.model.at : now };
  } else delete next.model;

  const profile: MentorProfile = {
    ...current,
    fullName: draft.fullName,
    city: draft.city,
    state: draft.state,
    linkedin: draft.linkedin,
    designation: draft.designation,
    experience: draft.experience,
    bio: draft.bio,
    domains: draft.domains,
    skills: draft.skills,
    stages: draft.stages,
    hours: draft.hours ?? current.hours,
    startups: draft.startups ?? current.startups,
    days: draft.days,
    from: draft.from,
    to: draft.to,
  };
  const ok = writeStored(MENTOR_KEYS.profile, profile) && writeStored(PENDING_KEY, next);
  return { profile, pending: next, outcome: { saved: true, asked, storageBlocked: !ok } };
}

/** Cancels one waiting request. */
export function demoCancelPending(key: keyof PendingChanges, pending: PendingChanges): PendingChanges {
  const next = { ...pending };
  delete next[key];
  writeStored(PENDING_KEY, next);
  return next;
}

/** ?demo=wrong-password shows the server's "wrong current password" answer. */
export function demoChangePassword(_current: string, _next: string, demo?: string): string | null {
  void _current;
  void _next;
  return demo === "wrong-password" ? "Your current password is not correct." : null;
}

/** Used by the form to read "is this model one that needs a note". */
export const needsNote = (modelId: string) => modelOf(modelId).note;
