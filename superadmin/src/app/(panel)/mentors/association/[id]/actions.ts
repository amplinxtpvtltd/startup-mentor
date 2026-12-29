"use server";

/**
 * Association request (Screen 18a) — server actions: Approve, Reject.
 *
 * Role check first (section "users", edit), id and reason re-checked here, then the seam's
 * database function decides only while the request is pending, refuses a Close while the
 * mentor still has open startups (PRD §6.4), updates the mentor and writes the audit row.
 */
import { revalidatePath } from "next/cache";
import { type ActionResult, safeAction } from "@/lib/backend";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";
import { decideAssociation } from "@/lib/mentors/data";
import { checkReason } from "@/lib/mentors/rules";

/** Role, then a valid id. Returns an error result, or null to continue. */
async function guard(requestId: unknown): Promise<ActionResult | null> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) return { ok: false, message: "You do not have permission to do this." };
  if (!isRecordId(requestId)) return { ok: false, message: "This association request was not found." };
  return null;
}

/** Calls the seam and turns its answer into a short message; refreshes the pages that show it. */
async function decide(requestId: string, decision: { kind: "approve" } | { kind: "reject"; reason: string }): Promise<ActionResult> {
  const result = await safeAction("decide association", () => decideAssociation(requestId, decision));
  // Refresh even when it was already decided, so the page shows the real state.
  revalidatePath(adminRoutes.association(requestId));
  revalidatePath(adminRoutes.mentors());
  revalidatePath(adminRoutes.users);
  if (!result.ok) return result;
  if (result.data.status === "not_pending") return { ok: false, message: "This request was already decided. The page now shows the result." };
  if (result.data.status === "blocked") return { ok: false, message: "This mentor's account is blocked. Unblock it in Users first." };
  if (result.data.status === "open_startups") return { ok: false, message: "The mentor still has open startups. Close them before closing the association." };
  return { ok: true, data: undefined };
}

/** Approve: paperwork verified, the mentor's term or status updated, mentor notified (server). */
export async function approveAssociationAction(requestId: unknown): Promise<ActionResult> {
  const denied = await guard(requestId);
  if (denied) return denied;
  return decide(requestId as string, { kind: "approve" });
}

/** Reject: a reason is required (≤ 300 characters); the mentor sees it (PRD §8). */
export async function rejectAssociationAction(requestId: unknown, reason: unknown): Promise<ActionResult> {
  const denied = await guard(requestId);
  if (denied) return denied;
  const text = typeof reason === "string" ? reason.trim() : "";
  const reasonError = checkReason(text);
  if (reasonError) return { ok: false, message: reasonError, fieldErrors: { reason: reasonError } };
  return decide(requestId as string, { kind: "reject", reason: text });
}
