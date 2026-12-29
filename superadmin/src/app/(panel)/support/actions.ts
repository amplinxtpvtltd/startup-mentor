"use server";

/**
 * Support server action (SA-05; prototype `support-detail.html`): "Send reply".
 *
 *  1. Role first: Support is Super Admin only (PRD §4.2; the database refuses too).
 *  2. Checks the id shape and the reply again (required, at most 1000 characters).
 *  3. Calls the seam through `safeAction`: it emails the sender and, only when that worked, stores
 *     the reply, marks the message Replied and writes the audit row (PRD §9).
 *  4. Refreshes the inbox and the message page.
 */
import { revalidatePath } from "next/cache";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { safeAction, type ActionResult } from "@/lib/backend";
import { adminRoutes } from "@/lib/routes";
import { replyToSupportMessage, type ReplyOutcome } from "@/lib/support";
import { checkReply } from "@/components/support/supportRules";
import { isRecordId } from "@/lib/ids";

/** Why the reply was not sent, in words. */
const NOT_SENT: Record<Exclude<ReplyOutcome, "sent">, string> = {
  already_replied: "This message was already answered by someone else. The page now shows that reply.",
  busy: "A reply to this message is being sent right now. Refresh the page in two minutes.",
  email_failed: "The email could not be sent, so the message stays Open. Please try again later.",
  not_found: "This message was not found.",
};

export async function sendSupportReplyAction(id: string, reply: string): Promise<ActionResult> {
  const session = await requireSection("support");
  if (!canEdit(session.role, "support")) return { ok: false, message: "You do not have permission to do this." };

  if (!isRecordId(id)) return { ok: false, message: "This message was not found." };
  const text = typeof reply === "string" ? reply.trim() : "";
  const replyError = checkReply(text);
  if (replyError) return { ok: false, message: replyError, fieldErrors: { reply: replyError } };

  const result = await safeAction("replyToSupportMessage", () => replyToSupportMessage(id, text));
  if (!result.ok) return result;

  // Refresh both pages either way: on "already_replied" the page then shows the reply that was sent.
  revalidatePath(adminRoutes.support);
  revalidatePath(adminRoutes.supportMessage(id));
  return result.data === "sent" ? { ok: true, data: undefined } : { ok: false, message: NOT_SENT[result.data] };
}
