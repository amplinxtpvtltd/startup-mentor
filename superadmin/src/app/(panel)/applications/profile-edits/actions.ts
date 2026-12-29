"use server";

/**
 * Server actions of the Profile edit detail page (SA-13, Superadmin PRD §6.3):
 * Approve or Reject (reason required) a startup's key profile edit.
 *
 * Each action checks the role (Super Admin / Reviewer may edit Applications), re-checks the
 * input on the server, calls the API seam through `runDecision` and refreshes the pages.
 * The database function re-checks the role and that the edit is still pending, applies the
 * change, notifies the startup and writes the audit row.
 */
import { revalidatePath } from "next/cache";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/backend";
import { approveProfileEdit, rejectProfileEdit } from "@/lib/applications/profileEdits";
import { reasonError } from "@/lib/applications/rules";
import { runDecision } from "@/lib/applications/runDecision";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";

const NO_PERMISSION: ActionResult = { ok: false, message: "You do not have permission to do this." };
const BAD_INPUT: ActionResult = { ok: false, message: "Something in the form is not valid. Refresh the page and try again." };

/** Refreshes the Profile edits tab (and its count) and the edit's detail page. */
function refresh(editId: string) {
  revalidatePath(adminRoutes.applications());
  revalidatePath(adminRoutes.profileEdit(editId));
}

/** Approve: the startup's profile takes the new values. */
export async function approveProfileEditAction(editId: unknown): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  if (!isRecordId(editId)) return BAD_INPUT;

  const result = await runDecision("approveProfileEdit", () => approveProfileEdit(editId));
  refresh(editId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}

/** Reject: a reason is required (PRD §8); the startup sees it. */
export async function rejectProfileEditAction(editId: unknown, reason: unknown): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  if (!isRecordId(editId)) return BAD_INPUT;
  const problem = reasonError(reason);
  if (problem) return { ok: false, message: problem, fieldErrors: { reason: problem } };

  const result = await runDecision("rejectProfileEdit", () => rejectProfileEdit(editId, (reason as string).trim()));
  refresh(editId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}
