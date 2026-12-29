"use server";

/**
 * Mentor review (Screen 17a–c) — server actions: Approve, Request changes, Not approved.
 *
 * Role check first (section "users", edit), inputs re-checked here (reason / note required,
 * ≤ 300 characters; at least one known item), then the seam's database function decides
 * only while the record is still "Pending approval" and writes the audit row.
 */
import { revalidatePath } from "next/cache";
import { type ActionResult, safeAction } from "@/lib/backend";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";
import { approveMentor, notApproveMentor, requestMentorChanges, type DecisionResult } from "@/lib/mentors/data";
import { checkReason, cleanChangeItems } from "@/lib/mentors/rules";

const NO_PERMISSION = "You do not have permission to do this.";
const ALREADY_DECIDED = "This record was already decided. The page now shows the result.";

/** Shared start of every action: role, then a valid id. Returns an error result, or null to continue. */
async function guard(approvalId: unknown): Promise<ActionResult | null> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) return { ok: false, message: NO_PERMISSION };
  if (!isRecordId(approvalId)) return { ok: false, message: "This mentor record was not found." };
  return null;
}

/** Turns the seam result into the action result and refreshes the pages that show it. */
function finish(approvalId: string, result: ActionResult<DecisionResult>): ActionResult {
  // Refresh even when someone else decided first, so the page shows the real state.
  revalidatePath(adminRoutes.mentorReview(approvalId));
  revalidatePath(adminRoutes.mentors());
  revalidatePath(adminRoutes.users);
  if (!result.ok) return result;
  if (result.data.status === "not_pending") return { ok: false, message: ALREADY_DECIDED };
  if (result.data.status === "blocked") return { ok: false, message: "This mentor's account is blocked. Unblock it in Users first." };
  if (result.data.status === "infected_document") {
    return { ok: false, message: "A signed document failed the virus scan. Use Request changes to ask for a new upload." };
  }
  return { ok: true, data: undefined };
}

/** Approve: documents Verified, mentor Active and visible to startups, welcome email (server). */
export async function approveMentorAction(approvalId: unknown): Promise<ActionResult> {
  const denied = await guard(approvalId);
  if (denied) return denied;
  const id = approvalId as string;
  return finish(id, await safeAction("approve mentor", () => approveMentor(id)));
}

/** Request changes (17b): at least one item + a note for the mentor. */
export async function requestChangesAction(approvalId: unknown, items: unknown, note: unknown): Promise<ActionResult> {
  const denied = await guard(approvalId);
  if (denied) return denied;
  const id = approvalId as string;

  const picked = cleanChangeItems(items);
  const text = typeof note === "string" ? note.trim() : "";
  const fieldErrors: Record<string, string> = {};
  if (picked.length === 0) fieldErrors.items = "Choose at least one item.";
  const noteError = checkReason(text, "Add a note.");
  if (noteError) fieldErrors.note = noteError;
  if (Object.keys(fieldErrors).length) return { ok: false, message: "Check the highlighted fields.", fieldErrors };

  return finish(id, await safeAction("request mentor changes", () => requestMentorChanges(id, picked, text)));
}

/** Not approved (17c) / Reject a profile change: a reason is required (PRD §8). */
export async function notApproveMentorAction(approvalId: unknown, reason: unknown): Promise<ActionResult> {
  const denied = await guard(approvalId);
  if (denied) return denied;
  const id = approvalId as string;

  const text = typeof reason === "string" ? reason.trim() : "";
  const reasonError = checkReason(text);
  if (reasonError) return { ok: false, message: reasonError, fieldErrors: { reason: reasonError } };

  return finish(id, await safeAction("not approve mentor", () => notApproveMentor(id, text)));
}
