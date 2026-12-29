/**
 * Startup registration wizard (Startup PRD S-07 and S-08): 7 steps that a founder fills in to apply.
 * Every step autosaves a draft, so the founder can stop and continue later (also from another device).
 *
 *   1 Basic details   2 Founders & team   3 Category   4 Business profile
 *   5 Documents       6 Contact & consent  7 Review & submit
 *
 * Where the data goes:
 *  - This file: types, blank drafts and the calls the buttons make. Safe for the browser.
 *  - `registration.data.ts`: loads the saved answers for the pages (server only).
 *  - `submit.ts`: sends the application (server action, because it also emails the receipt).
 * The database functions check the role, the state REGISTERING, sizes and required answers again.
 * Files go straight to private storage: documents to `startup-docs`, logo and photos to `photos`.
 */
import { createClient } from "@/lib/supabase/client";
import { fileMime, uploadPrivateFile } from "@/lib/supabase/upload";

/** The names of the 7 steps, in order. */
export const WIZARD_STEPS = ["Basic details", "Founders & team", "Category", "Business profile", "Documents", "Contact & consent", "Review & submit"] as const;
export const WIZARD_STEP_COUNT = WIZARD_STEPS.length;

/** Step 1: basic details. */
export interface Step1Draft {
  startupName: string;
  foundedYear: string;
  hqCity: string;
  hqState: string;
  website: string;
  linkedin: string;
  /** The logo in private storage, with its name and size for the screen. Empty = no logo. */
  logoPath: string;
  logoName: string;
  logoSize: number;
}

/** One founder in step 2. Founder 1 is the signed-up account holder (email and mobile verified at signup). */
export interface FounderDraft {
  name: string;
  role: string;
  email: string;
  /** Ten digits shown as "98765 43210". +91 (India) is fixed. */
  phone: string;
  linkedin: string;
  /** The photo in private storage. Empty = no photo. */
  photoPath: string;
}

/** Step 2: founders and team. */
export interface Step2Draft {
  founders: FounderDraft[];
  teamSize: string;
  members: Array<{ name: string; role: string }>;
}

/** Step 3: category, innovation domains, stage and funding stage. */
export interface Step3Draft {
  category: string;
  domains: string[];
  stage: string;
  funding: string;
}

/** Step 4: the business profile. This becomes the one-page profile mentors and investors see. */
export interface Step4Draft {
  problem: string;
  solution: string;
  customer: string;
  model: string;
  traction: string;
  /** Digits only (rupees), e.g. "150000000". Optional. */
  valuation: string;
  competitors: string[];
}

/** The five required long-text answers of step 4 with their limits (PRD S-07 step 4). */
export const BUSINESS_TEXT_FIELDS = [
  { id: "problem", label: "Problem", max: 500, rows: 4, hint: "What is broken today, for whom, and what it costs them." },
  { id: "solution", label: "Solution", max: 500, rows: 4, hint: "What you built and why it works better." },
  { id: "customer", label: "Target audience", max: 300, rows: 3, hint: "Who buys and who uses it." },
  { id: "model", label: "Business model", max: 300, rows: 3, hint: "How you charge." },
  { id: "traction", label: "Traction", max: 500, rows: 4, hint: "Pilots, customers, revenue, users or letters of intent." },
] as const;
export const MAX_COMPETITORS = 10;

/** An uploaded document: its name and size, its place in private storage, and a link that opens it for a short time. */
export interface UploadedDoc {
  name: string;
  size: number;
  path: string;
  url?: string;
}
/** Step 5: the documents uploaded so far (from `startup_documents`, not from a draft). */
export type Step5Draft = Partial<Record<"pitch" | "coi" | "pan" | "gst" | "dpiit", UploadedDoc>>;

/** The five documents of step 5 (PRD S-07 step 5). */
export const REGISTRATION_DOCS = [
  { id: "pitch", group: "pitch", label: "Pitch deck", required: true, types: ["application/pdf"], accept: "application/pdf", maxMB: 20, icon: "slideshow", hint: "PDF, max 20 MB" },
  { id: "coi", group: "company", label: "Certificate of Incorporation", required: true, types: ["application/pdf", "image/jpeg"], accept: "application/pdf,image/jpeg", maxMB: 10, icon: "badge", hint: "Issued by the Registrar of Companies" },
  { id: "pan", group: "company", label: "Company PAN", required: true, types: ["application/pdf", "image/jpeg"], accept: "application/pdf,image/jpeg", maxMB: 10, icon: "credit_card", hint: "PAN card of the company, not a founder" },
  { id: "gst", group: "company", label: "GST certificate", required: false, types: ["application/pdf", "image/jpeg"], accept: "application/pdf,image/jpeg", maxMB: 10, icon: "receipt_long", hint: "Only if you are registered for GST" },
  { id: "dpiit", group: "company", label: "DPIIT recognition", required: false, types: ["application/pdf", "image/jpeg"], accept: "application/pdf,image/jpeg", maxMB: 10, icon: "workspace_premium", hint: "Only if recognised under Startup India" },
] as const;
export type RegistrationDoc = (typeof REGISTRATION_DOCS)[number];

/** Step 6: who AmpliNxt contacts, and what the startup agrees to. */
export interface Step6Draft {
  /** Position of the chosen founder in the step 2 list, as text ("0", "1"…). Empty = none chosen. */
  contactPerson: string;
  /** Share the profile with mentors (required to apply). */
  consentShare: boolean;
  /** Share the profile with investors (optional). */
  consentInvestors: boolean;
  /** Programme updates and event invitations (optional). */
  consentComms: boolean;
  /** Newsletter subscription (optional). */
  consentNewsletter: boolean;
}

/** The signed-up account's verified contact details (locked on founder 1). */
export interface VerifiedAccount {
  email: string;
  phone: string;
}

/**
 * Blank drafts: what each step starts from when the server has no saved draft yet.
 * Every field is empty, so a new founder types everything themselves.
 */
export const EMPTY_STEP1: Step1Draft = { startupName: "", foundedYear: "", hqCity: "", hqState: "", website: "", linkedin: "", logoPath: "", logoName: "", logoSize: 0 };
export const EMPTY_FOUNDER: FounderDraft = { name: "", role: "", email: "", phone: "", linkedin: "", photoPath: "" };
export const EMPTY_STEP2: Step2Draft = { founders: [EMPTY_FOUNDER], teamSize: "", members: [] };
export const EMPTY_STEP3: Step3Draft = { category: "", domains: [], stage: "", funding: "" };
export const EMPTY_STEP4: Step4Draft = { problem: "", solution: "", customer: "", model: "", traction: "", valuation: "", competitors: [] };
export const EMPTY_STEP6: Step6Draft = { contactPerson: "", consentShare: false, consentInvestors: false, consentComms: false, consentNewsletter: false };

export const MAX_FOUNDERS = 6;
export const MAX_MEMBERS = 10;

/** A LinkedIn address the database accepts: https, on linkedin.com, with a page after it. */
export const isLinkedInUrl = (value: string) => /^https:\/\/([a-z0-9-]+\.)?linkedin\.com\/\S+$/.test(value.trim());

/** Saves one step's draft. `step` is 1 to 6; the founder must still be registering (checked by the database). */
export async function saveRegistrationDraft(step: number, data: unknown): Promise<void> {
  const { error } = await createClient().rpc("save_registration_draft", { p_step: step, p_data: data });
  if (error) throw error;
}

/** Uploads a logo or a founder photo (PNG / JPG, 2 MB) and returns its place in private storage. The draft keeps the place. */
export async function uploadWizardPhoto(file: File): Promise<string> {
  return uploadPrivateFile(createClient(), "photos", file);
}

/** Uploads one document of step 5 and records it. A replaced file is deleted from storage. */
export async function uploadRegistrationDoc(doc: RegistrationDoc["id"], file: File, replacedPath?: string): Promise<UploadedDoc> {
  const supabase = createClient();
  await saveRegistrationDraft(5, {}); // makes sure the startup row exists (someone may open step 5 first)
  const path = await uploadPrivateFile(supabase, "startup-docs", file);
  const { error } = await supabase.rpc("record_startup_document", { p_doc_type: doc, p_path: path, p_name: file.name.slice(-120), p_size: file.size, p_mime: fileMime(file) });
  if (error) {
    await supabase.storage.from("startup-docs").remove([path]); // not recorded: do not leave the file behind
    throw error;
  }
  if (replacedPath) await supabase.storage.from("startup-docs").remove([replacedPath]);
  return { name: file.name, size: file.size, path };
}

/** "Remove" on a document: first the record, then the file. */
export async function removeRegistrationDoc(doc: RegistrationDoc["id"], path: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc("remove_startup_document", { p_doc_type: doc });
  if (error) throw error;
  await supabase.storage.from("startup-docs").remove([path]);
}

/** All six saved steps together (what the review screen shows and what Submit sends). */
export interface RegistrationDrafts {
  step1: Step1Draft;
  step2: Step2Draft;
  step3: Step3Draft;
  step4: Step4Draft;
  step5: Step5Draft;
  step6: Step6Draft;
}

/** What the "Application submitted" screen shows. All of it comes from the server's record of the submission. */
export interface SubmissionReceipt {
  /** Where the receipt e-mail was sent. */
  accountEmail: string;
  startupName: string;
  /** Reference ID issued by the server. */
  refId: string;
  /** When the application was submitted (milliseconds, UTC). */
  submittedAt: number;
}

/** Founded-year choices: this year down to 2000, then "Before 2000". */
export function foundedYearOptions(currentYear: number): Array<{ value: string; label: string }> {
  const years: Array<{ value: string; label: string }> = [];
  for (let year = currentYear; year >= 2000; year -= 1) years.push({ value: String(year), label: String(year) });
  years.push({ value: "before-2000", label: "Before 2000" });
  return years;
}
