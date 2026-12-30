/**
 * Loads the approval status page (Mentor PRD M-15) on the server, as the signed-in mentor.
 */
import { createClient } from "@/lib/supabase/server";
import { toMs } from "@/lib/supabase/values";
import type { ApprovalData, ApprovalState, ChangeItem } from "./approval";
import { getMentorAccount, type MentorStatus } from "./guard";
import { ONBOARDING_STEP_COUNT, onboardingStepHref } from "./onboarding";
import { getOnboardingAnswers } from "./onboarding.data";

const STATES: Partial<Record<MentorStatus, ApprovalState>> = { pending_approval: "pending", changes_requested: "changes", not_approved: "rejected", active: "approved" };

/** One thing AmpliNxt asked to change, as `admin_decide_mentor_request` stores it. */
interface StoredItem {
  item: string;
  step: number;
  doc: "nda" | "moa" | null;
}

export async function getApprovalStatus(): Promise<ApprovalData> {
  const { userId, status } = await getMentorAccount();
  const supabase = await createClient();
  const [mentor, rejected, answers] = await Promise.all([
    supabase.from("mentors").select("submitted_at, decided_at, review_note, change_items, not_approved_reason").eq("profile_id", userId).single(),
    supabase.from("mentor_documents").select("doc_type, reject_reason").eq("status", "rejected"),
    getOnboardingAnswers(),
  ]);
  if (mentor.error) throw mentor.error;
  if (rejected.error) throw rejected.error;

  const items = (mentor.data.change_items as StoredItem[]).map((entry): ChangeItem => {
    const reason = rejected.data.find((d) => d.doc_type === entry.doc)?.reject_reason;
    // A signed document is always fixed on the last step (Upload & submit). The database stores the old number 6.
    const step = entry.doc ? ONBOARDING_STEP_COUNT : entry.step;
    return {
      text: entry.doc ? `${entry.item}: upload it again${reason ? `. ${reason}` : ""}` : entry.item,
      step,
      href: onboardingStepHref(step),
      clearDoc: entry.doc ?? undefined,
    };
  });
  return {
    now: Date.now(),
    state: STATES[status] ?? "pending",
    submittedAt: toMs(mentor.data.submitted_at),
    decidedAt: toMs(mentor.data.decided_at),
    note: mentor.data.review_note ?? "",
    items,
    rejectReason: mentor.data.not_approved_reason ?? "",
    answers,
  };
}
