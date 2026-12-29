/**
 * Mentors — form rules shared by the browser (fast feedback) and the server actions
 * (the real check). Pure module: no server code, no browser APIs.
 *
 * The browser check is NOT a security control: every server action runs these same
 * functions again, and the database repeats the key rules (unique email, one active
 * invitation per email, lengths) with constraints.
 */
import { COUNTRY_CODES, isValidEmail, isValidName, isValidPhone } from "@/lib/validation";
import { safeHttpsUrl } from "@/lib/safeUrl";
import { CHANGE_ITEMS, type ChangeItem, type SignInMethod } from "./model";

// ---------- Limits (Superadmin PRD §6.4, Mentor PRD M-09 to M-11) ----------
export const LIMITS = {
  nameMax: 80,
  emailMax: 254,
  cityMax: 60,
  linkMax: 200,
  designationMax: 80,
  organisationMax: 100,
  experienceMax: 60,
  bioMin: 100,
  bioMax: 600,
  otherDomainsMax: 5,
  otherDomainMax: 60,
  skillsMin: 3,
  skillsMax: 15,
  skillMax: 40,
  reasonMax: 300,
  photoBytes: 2 * 1024 * 1024,
  documentBytes: 10 * 1024 * 1024,
} as const;

/** Indian states and union territories (State / UT drop-down). */
export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;

/** Preferred startup stages (Mentor PRD M-11). */
export const STARTUP_STAGES = ["Idea", "Prototype", "MVP", "Early revenue", "Growth"] as const;

/** Skill suggestions shown as "+ chips" (examples from Mentor PRD M-11). */
export const SUGGESTED_SKILLS = ["Go-to-market", "Fundraising", "BIM", "Site safety", "Pilot projects", "Pricing", "Operations", "Hiring"] as const;

/** The two signed documents of an admin-added mentor. */
export const MENTOR_DOCS = [
  { key: "nda", label: "Signed NDA", icon: "description" },
  { key: "moa", label: "Signed MoA", icon: "gavel" },
] as const;
export type MentorDocKey = (typeof MENTOR_DOCS)[number]["key"];

export type FieldErrors = Record<string, string>;

// ---------- Invite mentor (prototype 16a / 16b) ----------

/** Name required (2–80) · valid email. "Already invited" is decided by the server. */
export function checkInvite(input: { name: string; email: string }): FieldErrors {
  const errors: FieldErrors = {};
  if (!isValidName(input.name)) errors.name = "Enter a name.";
  if (!isValidEmail(input.email)) errors.email = "Enter a valid email address.";
  return errors;
}

// ---------- Reasons (Not approved, Reject, Request changes note) ----------

/** A reason / note is required and at most 300 characters (PRD §8). Returns the error or null. */
export function checkReason(value: string, empty = "Add a reason."): string | null {
  const text = value.trim();
  if (!text) return empty;
  if (text.length > LIMITS.reasonMax) return `Keep it under ${LIMITS.reasonMax} characters.`;
  return null;
}

/** Keeps only known "Request changes" items, without duplicates. */
export function cleanChangeItems(value: unknown): ChangeItem[] {
  if (!Array.isArray(value)) return [];
  return CHANGE_ITEMS.filter((item) => value.includes(item));
}

// ---------- Add mentor wizard ----------

/** Everything typed in the wizard (files travel separately). */
export interface AddMentorProfile {
  fullName: string;
  email: string;
  countryCode: string;
  phone: string;
  city: string;
  state: string;
  linkedin: string;
  designation: string;
  organisation: string;
  /** As typed (a whole number 0–60 when valid). */
  experience: string;
  bio: string;
  /** Picked from the admin-managed list. */
  domains: string[];
  /** "Other" ticked: the domains typed by hand. */
  otherOpen: boolean;
  otherDomains: string[];
  skills: string[];
  stages: string[];
  method: SignInMethod;
}

export const EMPTY_PROFILE: AddMentorProfile = {
  fullName: "", email: "", countryCode: "+91", phone: "", city: "", state: "", linkedin: "",
  designation: "", organisation: "", experience: "", bio: "",
  domains: [], otherOpen: false, otherDomains: [], skills: [], stages: [], method: "password",
};

const LINKEDIN_RE = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/\S+$/i;

/** Step 1 — Personal details. */
export function checkPersonal(p: AddMentorProfile): FieldErrors {
  const e: FieldErrors = {};
  if (!isValidName(p.fullName)) e.fullName = "Enter the full name.";
  if (!isValidEmail(p.email)) e.email = "Enter a valid email address.";
  if (!COUNTRY_CODES.some((c) => c.value === p.countryCode) || !isValidPhone(p.countryCode, p.phone)) e.phone = "Enter a valid phone number.";
  if (p.city.trim().length < 2 || p.city.trim().length > LIMITS.cityMax) e.city = "Enter the city.";
  if (!(INDIAN_STATES as readonly string[]).includes(p.state)) e.state = "Select the state.";
  const link = p.linkedin.trim();
  if (link && (link.length > LIMITS.linkMax || !LINKEDIN_RE.test(link) || !safeHttpsUrl(link))) {
    e.linkedin = "Enter a LinkedIn address (https://www.linkedin.com/…).";
  }
  return e;
}

/** Step 2 — Professional details. */
export function checkProfessional(p: AddMentorProfile): FieldErrors {
  const e: FieldErrors = {};
  const years = Number(p.experience);
  // At least 2 characters: the database refuses shorter ones.
  if (p.designation.trim().length < 2 || p.designation.trim().length > LIMITS.designationMax) e.designation = "Enter the designation.";
  if (p.organisation.trim().length < 2 || p.organisation.trim().length > LIMITS.organisationMax) e.organisation = "Enter the organisation.";
  if (p.experience.trim() === "" || !Number.isInteger(years) || years < 0 || years > LIMITS.experienceMax) {
    e.experience = `Enter years of experience (0–${LIMITS.experienceMax}).`;
  }
  const bio = p.bio.trim().length;
  if (bio < LIMITS.bioMin || bio > LIMITS.bioMax) e.bio = `Write ${LIMITS.bioMin} to ${LIMITS.bioMax} characters (now ${bio}).`;
  return e;
}

/** Step 3 — Expertise. `allowedDomains` is the admin-managed list from the server. */
export function checkExpertise(p: AddMentorProfile, allowedDomains: readonly string[]): FieldErrors {
  const e: FieldErrors = {};
  const listed = p.domains.every((d) => allowedDomains.includes(d));
  const lowerList = allowedDomains.map((d) => d.toLowerCase());
  const others = p.otherDomains;
  const othersOk =
    others.length <= LIMITS.otherDomainsMax &&
    others.every((d) => d.trim() && d.length <= LIMITS.otherDomainMax && !lowerList.includes(d.toLowerCase())) &&
    new Set(others.map((d) => d.toLowerCase())).size === others.length;
  if (!listed || !othersOk) e.domains = "Remove the domains that are not allowed.";
  else if (p.domains.length + others.length < 1) e.domains = "Choose at least 1 domain.";
  else if (p.otherOpen && others.length === 0) e.domains = "Add at least 1 other domain.";

  const skillsOk =
    p.skills.length <= LIMITS.skillsMax &&
    p.skills.every((s) => s.trim() && s.length <= LIMITS.skillMax) &&
    new Set(p.skills.map((s) => s.toLowerCase())).size === p.skills.length;
  if (!skillsOk) e.skills = `Use up to ${LIMITS.skillsMax} skills of up to ${LIMITS.skillMax} characters.`;
  else if (p.skills.length < LIMITS.skillsMin) e.skills = "Add at least 3 skills.";

  if (!p.stages.every((s) => (STARTUP_STAGES as readonly string[]).includes(s))) e.stages = "Choose stages from the list.";
  return e;
}

/** File facts the rules need (works for a browser File and a server File alike). */
export interface FileFacts {
  name: string;
  type: string;
  size: number;
}

/** Photo: optional, PNG or JPG up to 2 MB. Returns the error or null. */
export function checkPhoto(file: FileFacts | null): string | null {
  if (!file) return null;
  return ["image/png", "image/jpeg"].includes(file.type) && file.size > 0 && file.size <= LIMITS.photoBytes
    ? null
    : "Photo must be a PNG or JPG up to 2 MB.";
}

/** Signed NDA / MoA: required, PDF up to 10 MB. Returns the error or null. */
export function checkPdf(file: FileFacts | null, label: string): string | null {
  if (!file) return `Upload the ${label.toLowerCase()} (PDF, up to 10 MB).`;
  return file.type === "application/pdf" && file.size > 0 && file.size <= LIMITS.documentBytes ? null : "File must be a PDF up to 10 MB.";
}

/** Step 4 — both documents. */
export function checkDocuments(docs: Record<MentorDocKey, FileFacts | null>): FieldErrors {
  const e: FieldErrors = {};
  for (const doc of MENTOR_DOCS) {
    const error = checkPdf(docs[doc.key], doc.label);
    if (error) e[doc.key] = error;
  }
  return e;
}

// ---------- Server side: read the wizard's JSON safely ----------

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.length <= max ? v : null);
const strList = (v: unknown, maxItems: number, maxLen: number): string[] | null =>
  Array.isArray(v) && v.length <= maxItems && v.every((x) => typeof x === "string" && x.length <= maxLen) ? (v as string[]).map((x) => x.trim()) : null;

/**
 * Turns the JSON the browser sent into a profile, or null when its shape is wrong.
 * Only the expected keys are kept (anything extra is dropped); values are trimmed.
 * The step checks above must still run on the result.
 */
export function parseProfile(raw: unknown): AddMentorProfile | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const text = {
    fullName: str(r.fullName, LIMITS.nameMax),
    email: str(r.email, LIMITS.emailMax),
    countryCode: str(r.countryCode, 5),
    phone: str(r.phone, 20),
    city: str(r.city, LIMITS.cityMax),
    state: str(r.state, 60),
    linkedin: str(r.linkedin, LIMITS.linkMax),
    designation: str(r.designation, LIMITS.designationMax),
    organisation: str(r.organisation, LIMITS.organisationMax),
    experience: str(r.experience, 3),
    bio: str(r.bio, LIMITS.bioMax + 50),
  };
  const domains = strList(r.domains, 50, 100);
  const otherDomains = strList(r.otherDomains, LIMITS.otherDomainsMax, LIMITS.otherDomainMax);
  const skills = strList(r.skills, LIMITS.skillsMax, LIMITS.skillMax);
  const stages = strList(r.stages, STARTUP_STAGES.length, 20);
  const method = r.method === "password" || r.method === "link" ? r.method : null;
  if (Object.values(text).some((v) => v === null) || !domains || !otherDomains || !skills || !stages || !method || typeof r.otherOpen !== "boolean") {
    return null;
  }
  const t = text as Record<keyof typeof text, string>;
  return {
    fullName: t.fullName.trim(),
    email: t.email.trim().toLowerCase(),
    countryCode: t.countryCode,
    phone: t.phone.trim(),
    city: t.city.trim(),
    state: t.state,
    linkedin: t.linkedin.trim(),
    designation: t.designation.trim(),
    organisation: t.organisation.trim(),
    experience: t.experience.trim(),
    bio: t.bio.trim(),
    domains,
    otherOpen: r.otherOpen,
    otherDomains,
    skills,
    stages,
    method,
  };
}
