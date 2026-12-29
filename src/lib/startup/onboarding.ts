/**
 * Onboarding of a selected startup (Startup PRD S-11): download two documents,
 * sign and stamp them, upload the signed copies, and wait for AmpliNxt to verify.
 * The Onboarding page and the Dashboard card read the same progress.
 *
 * This file is safe for the browser: types, helpers and the actions a button calls.
 * The page data is loaded on the server in `onboarding.data.ts`.
 * AmpliNxt verifies the documents in the Superadmin panel, never here.
 */
import { createClient } from "@/lib/supabase/client";
import { uploadPrivateFile } from "@/lib/supabase/upload";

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

/** An uploaded file: only its name and size are kept here (the real file goes to private storage). */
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
  /**
   * True only on the first load after AmpliNxt verified the documents, so the
   * "You're onboarded" confetti plays once. The server clears it after sending it.
   */
  celebrate?: boolean;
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

/** Uploads one signed copy to private storage, then records it. The database checks the state and the folder again. */
export async function uploadOnboardingDocument(key: OnboardingDocKey, file: File): Promise<void> {
  const supabase = createClient();
  const path = await uploadPrivateFile(supabase, "onboarding-docs", file);
  const { error } = await supabase.rpc("record_onboarding_document", {
    p_kind: key,
    p_path: path,
    p_name: file.name,
    p_size: file.size,
  });
  if (error) {
    // Not recorded: remove the file again so nothing is left behind.
    await supabase.storage.from("onboarding-docs").remove([path]);
    throw error;
  }
}

/** Sends both signed copies to AmpliNxt for verification. */
export async function submitOnboarding(): Promise<void> {
  const { error } = await createClient().rpc("submit_onboarding_documents");
  if (error) throw error;
}

/** Signed link (5 minutes) to the newest blank template AmpliNxt uploaded for this document. */
export async function getOnboardingTemplateUrl(key: OnboardingDocKey): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("onboarding_templates")
    .select("storage_path, file_name")
    .eq("kind", key)
    .neq("scan_status", "infected")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("no_template");
  const { data: link, error: linkError } = await supabase.storage
    .from("onboarding-docs")
    .createSignedUrl(data.storage_path, 300, { download: data.file_name });
  if (linkError) throw linkError;
  return link.signedUrl;
}
