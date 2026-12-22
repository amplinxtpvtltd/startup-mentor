/**
 * Onboarding of a selected startup (Startup PRD S-11): download two documents,
 * sign and stamp them, upload the signed copies, and wait for AmpliNxt to verify.
 * The Onboarding page and the Dashboard card read the same progress.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getOnboarding: `onboarding_documents` rows of the signed-in startup (template, signed copy, status) + reference id.
 *  - uploadOnboardingDocument: upload the file to the private bucket `onboarding-docs` (20 MB, PDF only, virus
 *    scan, quarantined until it passes: System Design §8). Store the file path in `onboarding_documents`.
 *    The server repeats the type and size checks; the browser checks below are only for quick feedback.
 *  - submitOnboarding: server function: needs both signed copies, sets status "pending", audits it, notifies admins.
 *  - Verification (approve / reject with a reason) is done by AmpliNxt in the Superadmin panel, never here.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
// PROTOTYPE ONLY – remove before release: fake data / behaviour used until Supabase is connected.
import { demoGetOnboarding, demoSubmitOnboarding, demoUploadDocument } from "@/demo/startup/onboardingDemo";

/** The two documents a selected startup signs, stamps and uploads. */
export type OnboardingDocKey = "agreement" | "terms";

/** Words shown for the signed copies (used by the dashboard card). */
export const ONBOARDING_DOC_NAMES: Record<OnboardingDocKey, string> = {
  agreement: "Signed Program Agreement",
  terms: "Signed Terms & Conditions",
};

/** Documents AmpliNxt sends for signing (production: managed in the admin panel). */
export const ONBOARDING_DOCS: ReadonlyArray<{ key: OnboardingDocKey; title: string; note: string }> = [
  { key: "agreement", title: "Program Agreement", note: "Program terms, roles and IP" },
  { key: "terms", title: "Terms & Conditions", note: "Code of conduct and program rules" },
];

/** Largest signed copy accepted (PRD §9). */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/**
 * in-progress  documents not all uploaded yet
 * pending      submitted, AmpliNxt is checking them
 * rejected     AmpliNxt asked for a re-upload (see `rejectReason`)
 * verified     done: Boot Camp, Mentors and Investor Connect are open
 */
export type OnboardingStatus = "in-progress" | "pending" | "rejected" | "verified";

/** An uploaded file: only its name and size are kept in the demo (the real file goes to private storage). */
export interface UploadedDoc {
  name: string;
  size: number;
}

export interface OnboardingProgress {
  status: OnboardingStatus;
  uploads: Partial<Record<OnboardingDocKey, UploadedDoc | null>>;
  /** When the documents were submitted (milliseconds, UTC). */
  submittedAt?: number;
  /** AmpliNxt's note when the status is "rejected". */
  rejectReason?: string;
}

/** Everything the Onboarding page needs from the server. */
export interface OnboardingData {
  /** When the server prepared this data (milliseconds, UTC). */
  preparedAt: number;
  /** The startup's reference ID. */
  refId: string;
  /** Current progress. */
  progress: OnboardingProgress;
}

/** "840 KB" or "2.8 MB". */
export function formatFileSize(bytes: number): string {
  return bytes < 1_048_576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`;
}

/**
 * Quick browser check of a picked file. Returns a message to show, or "" when it is fine.
 * Only a PDF (by type or by the ".pdf" ending) of at most 20 MB, and not empty.
 * The server repeats this check; nobody should rely on the browser's.
 */
export function checkOnboardingFile(file: { name: string; type: string; size: number }): string {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf) return "Only PDF files are accepted.";
  if (file.size > MAX_UPLOAD_BYTES) return `This file is ${formatFileSize(file.size)}. The limit is 20 MB.`;
  if (file.size === 0) return "This file is empty.";
  return "";
}

export async function getOnboarding(): Promise<OnboardingData> {
  return demoGetOnboarding(Date.now()); // PROTOTYPE ONLY – remove before release
}

/** Saves one signed copy. Only the name (cut to 120 characters for safe display) and size go to the record. */
export async function uploadOnboardingDocument(key: OnboardingDocKey, file: { name: string; size: number }): Promise<void> {
  demoUploadDocument(key, { name: file.name.slice(0, 120), size: file.size }); // PROTOTYPE ONLY – remove before release
}

/** Sends both signed copies to AmpliNxt for verification. */
export async function submitOnboarding(): Promise<void> {
  demoSubmitOnboarding(Date.now()); // PROTOTYPE ONLY – remove before release
}
