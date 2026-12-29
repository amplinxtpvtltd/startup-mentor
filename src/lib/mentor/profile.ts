/**
 * The mentor's profile (Mentor PRD M-26): what startups see about the mentor, and how the mentor edits it.
 *
 * Most changes go live when saved. Changes to the organisation and to the engagement model (with its fee
 * or equity note) first need AmpliNxt's approval; until then startups see the current values.
 *
 * Safe for the browser. The page data is loaded on the server in `profile.data.ts`; the password is changed by the
 * server action in `security.actions.ts`. The database repeats every rule of this file.
 */
import { createClient } from "@/lib/supabase/client";

export { STATES } from "@/lib/startup/options";
export { DOMAINS, STAGES } from "@/lib/startup/options";

/** Engagement models. Paid and Equity need a short note about the fee or the equity expected. */
export const MODELS = [
  { id: "pro-bono", label: "Pro bono", icon: "volunteer_activism", note: false, error: "" },
  { id: "paid", label: "Paid", icon: "payments", note: true, error: "Add a short note about your fee." },
  { id: "equity", label: "Equity", icon: "pie_chart", note: true, error: "Add a short note about the equity you expect." },
] as const;

export const DAYS = [
  { id: "mon", label: "Mon" },
  { id: "tue", label: "Tue" },
  { id: "wed", label: "Wed" },
  { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" },
  { id: "sat", label: "Sat" },
  { id: "sun", label: "Sun" },
] as const;

export const EXPERIENCE: Record<string, string> = { "0-5": "Under 5 years", "5-10": "5–10 years", "10-15": "10–15 years", "15-20": "15–20 years", "20+": "20+ years" };

export const BIO_MIN = 100;
export const BIO_MAX = 600;
export const NOTE_MAX = 300;
export const SKILL_MIN = 3;
export const SKILL_MAX = 15;

export const modelOf = (id: string) => MODELS.find((m) => m.id === id) ?? MODELS[0];

/** The saved profile: what startups see. */
export interface MentorProfile {
  fullName: string;
  city: string;
  state: string;
  linkedin: string;
  designation: string;
  organisation: string;
  experience: string;
  bio: string;
  domains: string[];
  /** Domains typed in onboarding under "Other". */
  otherDomains: string[];
  skills: string[];
  stages: string[];
  model: string;
  note: string;
  /** Null until the mentor fills in Engagement for the first time. */
  hours: number | null;
  startups: number;
  days: string[];
  /** "17:00" (IST), or "" when not set yet. */
  from: string;
  to: string;
}

/** Changes waiting for AmpliNxt. Each one is absent when nothing is waiting. */
export interface PendingChanges {
  organisation?: { from: string; to: string; at: number };
  model?: { from: string; to: string; fromNote: string; toNote: string; at: number };
}

/** The contact details (shown read-only; never shown to startups). */
export interface MentorContact {
  email: string;
  phone: string;
  /** True only when the number was really checked with a code. */
  phoneVerified: boolean;
  /**
   * How the mentor signs in. The server reads it from the auth account (a Google identity means "google").
   * A Google account has no AECO password, so "Login & security" hides the change-password form.
   */
  signInMethod: "google" | "password";
}

export interface ProfileData {
  /** When the server prepared this data (milliseconds, UTC). */
  now: number;
  profile: MentorProfile;
  contact: MentorContact;
  pending: PendingChanges;
}

/** What the edit form hands over on Save (numbers still unchecked until validated). */
export interface ProfileDraft extends Omit<MentorProfile, "hours" | "startups" | "otherDomains"> {
  hours: number | null;
  startups: number | null;
}

/** What a save did: the profile now live, the changes waiting, and the ones just sent for approval. */
export type SaveResult = { status: "saved"; profile: MentorProfile; pending: PendingChanges; asked: Array<keyof PendingChanges> } | { status: "capacity_below_current" };

/** The names of the approval fields as people read them. */
export const PENDING_NAMES: Record<keyof PendingChanges, string> = { organisation: "organisation", model: "engagement model" };

/** Saves the profile. Most fields go live at once; the organisation and the engagement model are sent to AmpliNxt. */
export async function saveMentorProfile(draft: ProfileDraft, current: MentorProfile, pending: PendingChanges): Promise<SaveResult> {
  // The database stores LinkedIn addresses with a small-letter host name.
  const linkedin = draft.linkedin ? new URL(draft.linkedin).href : "";
  const { data, error } = await createClient().rpc("save_mentor_profile", { p_profile: { ...draft, linkedin } });
  if (error?.message === "capacity_below_current") return { status: "capacity_below_current" };
  if (error) throw error;
  const asked = (data ?? []) as Array<keyof PendingChanges>;

  // Same rule as the database: a request stays while its value differs from the live one.
  const at = Date.now();
  const next: PendingChanges = {};
  if (draft.organisation !== current.organisation) {
    next.organisation = asked.includes("organisation") || !pending.organisation ? { from: current.organisation, to: draft.organisation, at } : pending.organisation;
  }
  if (draft.model !== current.model || draft.note !== current.note) {
    next.model = asked.includes("model") || !pending.model ? { from: current.model, to: draft.model, fromNote: current.note, toNote: draft.note, at } : pending.model;
  }
  const { organisation: _organisation, model: _model, note: _note, ...live } = draft;
  void [_organisation, _model, _note]; // these three only change after AmpliNxt approves
  return { status: "saved", asked, pending: next, profile: { ...current, ...live, linkedin, startups: draft.startups ?? current.startups } };
}

/** Takes back a change that is waiting for AmpliNxt. */
export async function cancelPendingChange(key: keyof PendingChanges, pending: PendingChanges): Promise<PendingChanges> {
  const { error } = await createClient().rpc("cancel_mentor_profile_change", { p_key: key });
  if (error) throw error;
  const next = { ...pending };
  delete next[key];
  return next;
}

// ---------------------------------------------------------------------------
// Rules (the server repeats them)
// ---------------------------------------------------------------------------

/** The fields that can show an error. */
export type FieldKey = "name" | "city" | "state" | "linkedin" | "org" | "designation" | "experience" | "bio" | "domains" | "skills" | "note" | "hours" | "startups" | "days" | "time";

/** Page order, so the first failing field is the one that gets focus. */
export const FIELD_ORDER: FieldKey[] = ["name", "city", "state", "linkedin", "org", "designation", "experience", "bio", "domains", "skills", "note", "hours", "startups", "days", "time"];

/** An https link on linkedin.com (or a sub-domain such as in.linkedin.com). */
export function isLinkedIn(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /(^|\.)linkedin\.com$/i.test(url.hostname);
  } catch {
    return false;
  }
}

/** Checks the whole profile. Returns the error text for every field that failed (an empty text means "use the field's own message"). */
export function validateProfile(d: ProfileDraft, hasOtherDomains: boolean): Partial<Record<FieldKey, string>> {
  const errors: Partial<Record<FieldKey, string>> = {};
  if (d.fullName.length < 2) errors.name = "Enter your full name.";
  if (d.city.length < 2) errors.city = "Enter your city.";
  if (!d.state) errors.state = "Select your state.";
  if (d.linkedin) {
    if (!/^https:\/\//i.test(d.linkedin)) errors.linkedin = "Enter a link that starts with https://";
    else if (!isLinkedIn(d.linkedin)) errors.linkedin = "Enter a linkedin.com profile link.";
  }
  if (d.organisation.length < 2) errors.org = "Enter your organisation.";
  if (d.designation.length < 2) errors.designation = "Enter your designation.";
  if (!d.experience) errors.experience = "Select your years of experience.";
  if (d.bio.length < BIO_MIN) errors.bio = `Write at least ${BIO_MIN} characters (${d.bio.length} now).`;
  if (!d.domains.length && !hasOtherDomains) errors.domains = "Choose at least 1 domain.";
  if (d.skills.length < SKILL_MIN) errors.skills = `Add at least ${SKILL_MIN} skills (${d.skills.length} now).`;
  const model = modelOf(d.model);
  if (model.note && !d.note) errors.note = model.error;
  if (d.hours === null || !Number.isInteger(d.hours) || d.hours < 1 || d.hours > 40) errors.hours = "Enter between 1 and 40 hours.";
  if (d.startups === null || !Number.isInteger(d.startups) || d.startups < 1 || d.startups > 10) errors.startups = "Enter between 1 and 10 startups.";
  if (!d.days.length) errors.days = "Choose at least 1 day.";
  if (!d.from || !d.to || d.to <= d.from) errors.time = "End time must be after the start time.";
  return errors;
}

/** "17:00" becomes "5 PM", "17:30" becomes "5:30 PM". */
export function to12Hour(time: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return "";
  const hour = Number(match[1]);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}${match[2] === "00" ? "" : `:${match[2]}`} ${suffix}`;
}

/** 0 to 4: one point for each password rule met (length 8+, uppercase, number, symbol). */
export const passwordScore = (value: string): number => Number(value.length >= 8) + Number(/[A-Z]/.test(value)) + Number(/[0-9]/.test(value)) + Number(/[^A-Za-z0-9]/.test(value));
