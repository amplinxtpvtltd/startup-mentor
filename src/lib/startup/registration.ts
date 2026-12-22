/**
 * Startup registration wizard (Startup PRD S-07 and S-08): 7 steps that a founder fills in to apply.
 * Every step autosaves a draft, so the founder can stop and continue later (also from another device).
 *
 *   1 Basic details   2 Founders & team   3 Category   4 Business profile
 *   5 Documents       6 Contact & consent  7 Review & submit
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getRegistrationDraft: read the `startups` row (registration data of the 7 steps) of the signed-in founder.
 *  - saveRegistrationDraft: save one step's draft (upsert). The server validates it again (required fields,
 *    lengths, https links, file type and size) and only a founder in state REGISTERING may save.
 *  - submitApplication: server function. Checks every step is complete, sets status SUBMITTED, creates the
 *    reference ID, sends the receipt email, and audits it. Nobody can edit the answers directly afterwards.
 *  - Files (logo, pitch deck, company documents) go to private storage; only names and sizes are kept in a draft.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
// PROTOTYPE ONLY – remove before release: fake behaviour used until Supabase is connected.
import { DEMO_ACCOUNT, demoSaveDraft, demoSubmitRegistration } from "@/demo/startup/registrationDemo";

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
}

/** One founder in step 2. Founder 1 is the signed-up account holder (email and mobile verified at signup). */
export interface FounderDraft {
  name: string;
  role: string;
  email: string;
  /** Ten digits shown as "98765 43210". +91 (India) is fixed. */
  phone: string;
  linkedin: string;
}

/** Step 2: founders and team. Photos are not part of the draft (they go to private storage). */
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

/** Step 5: the documents. Only names and sizes are kept in the draft (the real files go to private storage). */
export type Step5Draft = Partial<Record<"pitch" | "coi" | "pan" | "gst" | "dpiit", { name: string; size: number }>>;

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

export const MAX_FOUNDERS = 6;
export const MAX_MEMBERS = 10;

/** Reads the verified email and mobile of the signed-in founder. PRODUCTION: from the server session, never from the page. */
export async function getVerifiedAccount(): Promise<VerifiedAccount> {
  return DEMO_ACCOUNT; // PROTOTYPE ONLY – remove before release
}

/** Saves one step's draft. `step` is 1 to 7. */
export async function saveRegistrationDraft(step: number, data: unknown): Promise<void> {
  demoSaveDraft(step, data); // PROTOTYPE ONLY – remove before release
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

/**
 * Submits the application (PRD S-07 -> S-08).
 * PRODUCTION: POST to the server, which re-checks every mandatory field, stores the application,
 * issues the reference ID, e-mails the receipt, and returns { submittedAt }. Never trust this screen's own check.
 */
export async function submitRegistration(drafts: RegistrationDrafts): Promise<void> {
  demoSubmitRegistration(drafts); // PROTOTYPE ONLY – remove before release
}

/** Founded-year choices: this year down to 2000, then "Before 2000". */
export function foundedYearOptions(currentYear: number): Array<{ value: string; label: string }> {
  const years: Array<{ value: string; label: string }> = [];
  for (let year = currentYear; year >= 2000; year -= 1) years.push({ value: String(year), label: String(year) });
  years.push({ value: "before-2000", label: "Before 2000" });
  return years;
}
