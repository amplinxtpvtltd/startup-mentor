/**
 * Mentor onboarding (Mentor PRD M-06 to M-15): seven steps a new mentor completes before AmpliNxt approves them.
 *
 *   1 Personal · 2 Professional · 3 Expertise · 4 Engagement · 5 Download · 6 Sign · 7 Upload & submit
 *
 * Download (5) and Sign (6) share one page (/step-5); Upload & submit is /step-7.
 *
 * Safe for the browser: types, helpers and what the buttons call. The page data is loaded on the server in
 * `onboarding.data.ts`. Drafts are kept in the database, never in browser storage.
 */
import { mentorRoutes } from "@/lib/portal/routes";
import { createClient } from "@/lib/supabase/client";
import { uploadPrivateFile } from "@/lib/supabase/upload";
import { DEFAULT_COUNTRY_CODE } from "@/lib/validation";

export const ONBOARDING_STEPS = ["Personal", "Professional", "Expertise", "Engagement", "Download", "Sign", "Upload & submit"] as const;
export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;

/** The page of a step. Steps 5 and 6 share a page; step 6 jumps to its "Sign" card. */
export function onboardingStepHref(step: number): string {
  if (step === 6) return `${mentorRoutes.onboardingStep(5)}#sign`;
  return mentorRoutes.onboardingStep(step);
}

export interface MentorStep1Draft {
  fullName: string;
  city: string;
  state: string;
  linkedin: string;
  /** Used only when the account has no phone yet (invited mentors): "+91" and the number as typed. */
  phoneCountry: string;
  phone: string;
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

/** Step 4: how the mentor wants to mentor, and on which days. */
export interface MentorStep4Draft {
  /** "pro-bono", "paid" or "equity". */
  model: string;
  /** Fee or equity note; empty for Pro bono. */
  note: string;
  /** "mon" to "sun". */
  days: string[];
}

/** Empty starting values of steps 1 to 4 (used until the server sends a saved draft). */
export const EMPTY_STEP1: MentorStep1Draft = { fullName: "", city: "", state: "", linkedin: "", phoneCountry: DEFAULT_COUNTRY_CODE, phone: "" };
export const EMPTY_STEP2: MentorStep2Draft = { designation: "", organisation: "", experience: "", bio: "" };
export const EMPTY_STEP3: MentorStep3Draft = { domains: [], otherDomains: [], skills: [], stages: [] };
export const EMPTY_STEP4: MentorStep4Draft = { model: "pro-bono", note: "", days: [] };

/** The signed-in account's details from signup (shown read-only). */
export interface OnboardingAccount {
  fullName: string;
  /** "+91 98765 43210", or "" when the account has no phone yet (step 1 then asks for it). */
  phone: string;
  /** True only when the number was really checked with a code. */
  phoneVerified: boolean;
  email: string;
  /** The organisation the mentor signed up with (a company e-mail), or "". */
  organisation: string;
}

export const BIO_MIN = 100;
export const BIO_MAX = 600;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_TYPES = ["image/png", "image/jpeg"];

/** The steps whose answers are saved as a draft. (The signed copies of step 7 are files, saved when they are picked.) */
export type DraftKey = "step1" | "step2" | "step3" | "step4" | "step5";

/**
 * The drafts saved since this page was loaded. The browser's Back button can show an earlier copy of a step, with the
 * answers from before the last save; without this, the next autosave would write those old answers back.
 */
const savedHere: Partial<Record<DraftKey, object>> = {};

/** The newest answers of a step: the ones saved in this visit, else what the server sent. */
export const newestDraft = <T extends object | null>(key: DraftKey, fromServer: T): T => (savedHere[key] as T | undefined) ?? fromServer;

/** Saves one step's draft in the database. Only while the mentor is onboarding or fixing what AmpliNxt asked for. */
export async function saveOnboardingDraft(key: DraftKey, data: object): Promise<void> {
  const { error } = await createClient().rpc("save_mentor_onboarding_draft", { p_key: key, p_data: data });
  if (error) throw error;
  savedHere[key] = data;
}

export type AgreementId = "nda" | "moa";

/** The newest blank agreement AmpliNxt published, or null when there is none yet. */
export interface AgreementTemplate {
  version: number;
  fileName: string;
}
export type AgreementTemplates = Record<AgreementId, AgreementTemplate | null>;

/** Signed link (5 minutes) to download the newest blank NDA or MoA from private storage. */
export async function getAgreementDownloadUrl(doc: AgreementId): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("mentor_agreement_templates")
    .select("storage_path, file_name")
    .eq("kind", doc)
    .neq("scan_status", "infected")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("no_template");
  const { data: link, error: linkError } = await supabase.storage.from("mentor-docs").createSignedUrl(data.storage_path, 300, { download: data.file_name });
  if (linkError) throw linkError;
  return link.signedUrl;
}

/** A signed copy uploaded in the last step (/step-7): only the name and size are shown (the file is in private storage). */
export interface SignedCopy {
  name: string;
  size: number;
}
export type MentorStep7Draft = { nda: SignedCopy | null; moa: SignedCopy | null };

/** Steps 5 and 6: which agreements were downloaded and whether the mentor confirmed signing. */
export interface MentorStep5Draft {
  downloaded: { nda: boolean; moa: boolean };
  signed: boolean;
}
export const EMPTY_STEP5: MentorStep5Draft = { downloaded: { nda: false, moa: false }, signed: false };

/** What the mentor saved in the earlier steps, for the review page (/step-7). Every value comes from the server. */
export interface OnboardingAnswers {
  step1: MentorStep1Draft;
  step2: MentorStep2Draft;
  step3: MentorStep3Draft;
  step4: MentorStep4Draft;
  step5: MentorStep5Draft;
  step7: MentorStep7Draft;
}

/** Uploads a signed copy to private storage and records it. The database checks the state and the folder again. */
export async function uploadSignedCopy(doc: AgreementId, file: File): Promise<void> {
  const supabase = createClient();
  const { data: before, error: beforeError } = await supabase.from("mentor_documents").select("storage_path").eq("doc_type", doc).maybeSingle();
  if (beforeError) throw beforeError;
  const path = await uploadPrivateFile(supabase, "mentor-docs", file);
  const { error } = await supabase.rpc("record_mentor_document", { p_doc_type: doc, p_path: path, p_name: file.name, p_size: file.size });
  if (error) {
    await supabase.storage.from("mentor-docs").remove([path]); // not recorded: leave nothing behind
    throw error;
  }
  if (before) await supabase.storage.from("mentor-docs").remove([before.storage_path]); // the replaced copy
}

/** Signed link (5 minutes) to preview a signed copy the mentor uploaded. */
export async function getSignedCopyUrl(doc: AgreementId): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase.from("mentor_documents").select("storage_path").eq("doc_type", doc).neq("scan_status", "infected").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("no_file");
  const { data: link, error: linkError } = await supabase.storage.from("mentor-docs").createSignedUrl(data.storage_path, 300);
  if (linkError) throw linkError;
  return link.signedUrl;
}

/** Saves the profile photo (or removes it with null) and deletes the previous file. */
export async function saveMentorPhoto(file: File | null): Promise<void> {
  const supabase = createClient();
  const path = file ? await uploadPrivateFile(supabase, "photos", file) : null;
  const { data: old, error } = await supabase.rpc("set_mentor_photo", { p_path: path });
  if (error) {
    if (path) await supabase.storage.from("photos").remove([path]); // not recorded: leave nothing behind
    throw error;
  }
  if (old) await supabase.storage.from("photos").remove([old as string]);
}

/** What the database found missing, in words. Anything else is shown as a general error. */
const SUBMIT_PROBLEMS: Record<string, string> = {
  name_missing: "Enter your full name in step 1.",
  phone_missing: "Enter a valid phone number in step 1.",
  domain_missing: "Choose at least 1 domain in step 3.",
  engagement_missing: "Choose how you want to mentor in step 4.",
  note_missing: "Add a short note about your fee or equity in step 4.",
  days_missing: "Choose at least 1 available day in step 4.",
  not_signed: "Confirm in step 6 that you have signed both documents.",
  missing_documents: "Upload both signed documents again.",
  not_editable: "Your onboarding was already sent. Refresh the page to see its status.",
};

/**
 * Sends the onboarding for AmpliNxt's approval (M-14). The database checks every rule again, sets the status to
 * "pending approval" and tells AmpliNxt. Returns what is missing in words, or null when it was sent.
 */
export async function submitOnboarding(): Promise<string | null> {
  const { error } = await createClient().rpc("submit_mentor_onboarding");
  if (!error) return null;
  const problem = SUBMIT_PROBLEMS[error.message];
  if (problem) return problem;
  // 23514: an answer breaks a rule of the profile table (too short, too long, not in the list).
  if (error.code === "23514") return "One of your answers is too short or too long. Check steps 1 to 4.";
  throw error;
}
