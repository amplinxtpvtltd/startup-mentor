/**
 * Mentor onboarding (Mentor PRD M-06 to M-15): six steps a new mentor completes before AmpliNxt approves them.
 *
 *   1 Personal · 2 Professional · 3 Expertise · 4 Download · 5 Sign · 6 Upload & submit
 *
 * Download (4) and Sign (5) share one page; the file names keep their old numbers because an Engagement
 * step was removed on 10 Dec 2026 (engagement is now set in the Profile).
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - saveOnboardingDraft: PUT the draft of one step to the server (it stays on the server, not in the browser).
 *  - getOnboardingAccount: the name, phone and signup organisation from the signed-in account.
 */
import { notConnected } from "@/lib/backend";
import { mentorRoutes } from "@/lib/portal/routes";

export const ONBOARDING_STEPS = ["Personal", "Professional", "Expertise", "Download", "Sign", "Upload & submit"] as const;
export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;

/** The page of a step. Step 4 and 5 share a page; step 5 jumps to its "Sign" card. */
export function onboardingStepHref(step: number): string {
  if (step === 4) return mentorRoutes.onboardingStep(5);
  if (step === 5) return `${mentorRoutes.onboardingStep(5)}#sign`;
  if (step === 6) return mentorRoutes.onboardingStep(7);
  return mentorRoutes.onboardingStep(step);
}

export interface MentorStep1Draft {
  fullName: string;
  city: string;
  state: string;
  linkedin: string;
}

export interface MentorStep2Draft {
  designation: string;
  organisation: string;
  experience: string;
  bio: string;
}

export interface MentorStep3Draft {
  domains: string[];
  otherDomains: string[];
  skills: string[];
  stages: string[];
}

/** Empty starting values of steps 1 to 3 (used until the server sends a saved draft). */
export const EMPTY_STEP1: MentorStep1Draft = { fullName: "", city: "", state: "", linkedin: "" };
export const EMPTY_STEP2: MentorStep2Draft = { designation: "", organisation: "", experience: "", bio: "" };
export const EMPTY_STEP3: MentorStep3Draft = { domains: [], otherDomains: [], skills: [], stages: [] };

/** The signed-in account's details from signup (shown read-only). */
export interface OnboardingAccount {
  fullName: string;
  /** "+91 98765 43210" */
  phone: string;
  email: string;
  /** The organisation the mentor signed up with (a company e-mail), or "". */
  organisation: string;
}

export const BIO_MIN = 100;
export const BIO_MAX = 600;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_TYPES = ["image/png", "image/jpeg"];

/** Saves one step's draft. `key` is "step1", "step2", "step3", "step5" or "step7". */
// Not connected yet: replace with the Supabase call described above.
export async function saveOnboardingDraft(key: string, data: unknown): Promise<void> {
  void key;
  void data;
  return notConnected("saveOnboardingDraft");
}

// Not connected yet: replace with the Supabase call described above.
export async function getOnboardingAccount(): Promise<OnboardingAccount> {
  return notConnected("getOnboardingAccount");
}

/**
 * Gets a short-lived signed link to download one agreement template (NDA or MoA) from private storage.
 * PRODUCTION: the server checks the mentor is signed in and returns a link that expires in minutes.
 */
// Not connected yet: replace with the Supabase call described above.
export async function getAgreementDownloadUrl(doc: "nda" | "moa"): Promise<string> {
  void doc;
  return notConnected("getAgreementDownloadUrl");
}

/** The two signed copies uploaded in step 7: only the name and size are kept (the file goes to private storage). */
export interface SignedCopy {
  name: string;
  size: number;
}
export type MentorStep7Draft = { nda: SignedCopy | null; moa: SignedCopy | null };

/** What the mentor saved in the earlier steps, for the review page (step 7). Every value comes from the server. */
export interface OnboardingAnswers {
  step1: MentorStep1Draft;
  step2: MentorStep2Draft;
  step3: MentorStep3Draft;
  /** Step 4 and 5: which agreements were downloaded and whether the mentor confirmed signing. */
  step5: { downloaded: { nda: boolean; moa: boolean }; signed: boolean };
  step7: MentorStep7Draft;
}

/** Loads everything the mentor saved in steps 1 to 7. */
// Not connected yet: replace with the Supabase call described above.
export async function getOnboardingAnswers(): Promise<OnboardingAnswers> {
  return notConnected("getOnboardingAnswers");
}

/** Gets a short-lived signed link to preview a signed copy the mentor uploaded (private storage). */
// Not connected yet: replace with the Supabase call described above.
export async function getSignedCopyUrl(doc: "nda" | "moa"): Promise<string> {
  void doc;
  return notConnected("getSignedCopyUrl");
}

/**
 * Sends the onboarding for AmpliNxt's approval (M-14). PRODUCTION: POST to the server, which re-checks every rule,
 * sets the status to "pending approval" and notifies AmpliNxt. The browser never decides the status.
 */
// Not connected yet: replace with the Supabase call described above.
export async function submitOnboarding(): Promise<void> {
  return notConnected("submitOnboarding");
}
