/**
 * Approval status of a mentor who has submitted onboarding (Mentor PRD M-15).
 *
 * The status comes from the server: PENDING_APPROVAL, CHANGES_REQUESTED, NOT_APPROVED or ACTIVE. An ACTIVE mentor
 * goes straight to the dashboard and never sees this page. The browser never decides the status.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getApprovalStatus: the status, the reviewer's note and items, and the reason when not approved, from the server.
 *  - clearSignedCopy: DELETE the rejected signed document so Step 6 opens with an empty uploader.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
// PROTOTYPE ONLY – remove before release: fake review outcome and browser storage.
import { demoClearSignedCopy } from "@/demo/mentor/onboardingDemo";
import { DAY } from "@/lib/datetime";
import { mentorRoutes } from "@/lib/portal/routes";
import { onboardingStepHref } from "@/lib/mentor/onboarding";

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
}

/** PROTOTYPE ONLY – remove before release: `state` is the prototype's ?state= switch. */
export async function getApprovalStatus(state: string | undefined, now: number = Date.now()): Promise<ApprovalData> {
  return {
    now,
    state: APPROVAL_STATES.find((s) => s === state) ?? "pending",
    submittedAt: now - 2 * DAY, // the page prefers the time kept by step 7 when the browser has it
    decidedAt: now,
    note: "Thanks for applying. Please fix the two items below and submit again.",
    items: [
      { text: "Signed MoA: the signature on the last page is missing.", step: 7, href: `${mentorRoutes.onboardingStep(7)}#uploads`, clearDoc: "moa" },
      { text: "Short bio: add one example of a project you led.", step: 2, href: onboardingStepHref(2) },
    ],
    rejectReason: "Your expertise does not match the domains our startups need right now.",
  };
}

export async function clearSignedCopy(doc: "nda" | "moa"): Promise<void> {
  demoClearSignedCopy(doc); // PROTOTYPE ONLY – remove before release
}
