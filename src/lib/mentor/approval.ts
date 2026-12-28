/**
 * Approval status of a mentor who has submitted onboarding (Mentor PRD M-15).
 *
 * The status comes from the server: PENDING_APPROVAL, CHANGES_REQUESTED, NOT_APPROVED or ACTIVE. An ACTIVE mentor
 * goes straight to the dashboard and never sees this page. The browser never decides the status.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getApprovalStatus: the status, the reviewer's note and items, and the reason when not approved, from the server.
 *  - clearSignedCopy: DELETE the rejected signed document so Step 6 opens with an empty uploader.
 */
import { notConnected } from "@/lib/backend";
import type { MentorStep1Draft, MentorStep2Draft, MentorStep3Draft, MentorStep7Draft } from "@/lib/mentor/onboarding";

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
  answers: { step1: MentorStep1Draft; step2: MentorStep2Draft; step3: MentorStep3Draft; step7: MentorStep7Draft };
}

/** Loads the mentor's approval status, the reviewer's note and items, and the reject reason from the server. */
// Not connected yet: replace with the Supabase call described above.
export async function getApprovalStatus(): Promise<ApprovalData> {
  return notConnected("getApprovalStatus");
}

/** Deletes the rejected signed document so Step 6 opens with an empty uploader. */
// Not connected yet: replace with the Supabase call described above.
export async function clearSignedCopy(doc: "nda" | "moa"): Promise<void> {
  void doc;
  return notConnected("clearSignedCopy");
}
