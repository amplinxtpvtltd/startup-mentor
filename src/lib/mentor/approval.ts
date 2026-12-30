/**
 * Approval status of a mentor who has submitted onboarding (Mentor PRD M-15).
 *
 * The status comes from the server: PENDING_APPROVAL, CHANGES_REQUESTED, NOT_APPROVED or ACTIVE. An ACTIVE mentor
 * goes straight to the dashboard and never sees this page. The browser never decides the status.
 * This file is safe for the browser; the page data is loaded on the server in `approval.data.ts`.
 */
import type { MentorStep1Draft, MentorStep2Draft, MentorStep3Draft, MentorStep4Draft, MentorStep7Draft } from "@/lib/mentor/onboarding";
import { createClient } from "@/lib/supabase/client";

export type ApprovalState = "pending" | "changes" | "rejected" | "approved";
export const APPROVAL_STATES: ApprovalState[] = ["pending", "changes", "rejected", "approved"];

export interface ChangeItem {
  text: string;
  step: number;
  href: string;
  /** The signed document to clear when the mentor chooses "Fix now" (re-uploading clears it, PRD M-15). */
  clearDoc?: "nda" | "moa";
}

export interface ApprovalData {
  now: number;
  state: ApprovalState;
  /** When the onboarding was submitted (milliseconds, UTC). */
  submittedAt: number;
  /** When AmpliNxt decided (approved), milliseconds. */
  decidedAt: number;
  note: string;
  items: ChangeItem[];
  rejectReason: string;
  /** What the mentor sent in onboarding (read-only "View my profile" sheet), from the server. */
  answers: { step1: MentorStep1Draft; step2: MentorStep2Draft; step3: MentorStep3Draft; step4: MentorStep4Draft; step7: MentorStep7Draft };
}

/** Removes the rejected signed document, so Step 7 opens with an empty uploader. Does nothing when it is already gone. */
export async function clearSignedCopy(doc: "nda" | "moa"): Promise<void> {
  const supabase = createClient();
  const { data, error } = await supabase.from("mentor_documents").select("storage_path").eq("doc_type", doc).eq("status", "rejected").maybeSingle();
  if (error) throw error;
  if (!data) return;
  const { error: clearError } = await supabase.rpc("clear_mentor_document", { p_doc_type: doc });
  if (clearError) throw clearError;
  // The file itself. If this fails, only an unused private file stays behind.
  await supabase.storage.from("mentor-docs").remove([data.storage_path]);
}
