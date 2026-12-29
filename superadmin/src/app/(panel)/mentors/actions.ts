"use server";

/**
 * Mentors (SA-14) — server actions of the list page: Invite mentor, Reset password /
 * Resend link, and Email sign-in details to the mentor.
 *
 * Each action checks the role first (section "users", edit), re-checks every input,
 * calls the API seam through `safeAction`, and refreshes the list. The backend writes
 * the audit rows (invitation sent, credential reset, credential shared).
 *
 * Secrets: the temporary password / set-password link is made by the server and passes
 * through here only on its way to the screen. It is never logged, stored or put into
 * an error message by this file.
 */
import { revalidatePath } from "next/cache";
import { type ActionResult, safeAction } from "@/lib/backend";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";
import { emailMentorCredential, inviteMentor, reissueMentorCredential } from "@/lib/mentors/accounts";
import { type IssuedCredential, MENTOR_TEMPLATES } from "@/lib/mentors/model";
import { checkInvite } from "@/lib/mentors/rules";
import { addMentorTemplate } from "@/lib/mentors/templates";
import { readTemplateFiles } from "@/lib/server/templateFiles";

const NO_PERMISSION = "You do not have permission to do this.";
/** The Mentors list (all tabs share one path; the tab is in the query). */
const MENTORS_PATH = adminRoutes.mentors();

/** Invite mentor (pop-up 16a / 16b): name + email; one active invitation per email (server). */
export async function inviteMentorAction(input: { name?: unknown; email?: unknown }): Promise<ActionResult> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) return { ok: false, message: NO_PERMISSION };

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const fieldErrors = checkInvite({ name, email });
  if (Object.keys(fieldErrors).length) return { ok: false, message: "Check the highlighted fields.", fieldErrors };

  const result = await safeAction("invite mentor", () => inviteMentor({ name, email }));
  if (!result.ok) return result;
  if (result.data.status === "already_invited") {
    return { ok: false, message: "Check the highlighted fields.", fieldErrors: { email: "This email has already been invited." } };
  }
  if (result.data.status === "already_user") {
    return { ok: false, message: "Check the highlighted fields.", fieldErrors: { email: "This email already has an account." } };
  }
  revalidatePath(MENTORS_PATH);
  revalidatePath(adminRoutes.users);
  return { ok: true, data: undefined };
}

/**
 * Reset password / Resend link for an admin-added mentor. Returns the NEW secret once;
 * the old one stops working at once (server).
 */
export async function reissueCredentialAction(mentorId: unknown): Promise<ActionResult<IssuedCredential>> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) return { ok: false, message: NO_PERMISSION };
  if (!isRecordId(mentorId)) return { ok: false, message: "This mentor was not found." };

  const result = await safeAction("reissue mentor credential", () => reissueMentorCredential(mentorId));
  if (!result.ok) return result;
  if (!result.data) return { ok: false, message: "This mentor was not found, or the account is blocked." };
  return { ok: true, data: result.data };
}

/**
 * "Email to mentor": sends the secret just shown to the mentor's own email address.
 * The server accepts it only if it matches the stored hash and has not expired.
 */
export async function emailCredentialAction(mentorId: unknown, secret: unknown): Promise<ActionResult> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) return { ok: false, message: NO_PERMISSION };
  if (!isRecordId(mentorId) || typeof secret !== "string" || secret.length === 0 || secret.length > 2048) {
    return { ok: false, message: "These sign-in details can no longer be emailed. Make new ones from Mentors." };
  }

  const result = await safeAction("email mentor credential", () => emailMentorCredential(mentorId, secret));
  if (!result.ok) return result;
  if (result.data.status === "invalid") {
    return { ok: false, message: "These sign-in details have expired or were replaced. Make new ones from Mentors." };
  }
  return { ok: true, data: undefined };
}

/** Upload document templates (Approve tab): FormData with an optional PDF under `nda` and/or `moa`. */
export async function saveMentorTemplatesAction(formData: FormData): Promise<ActionResult> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) return { ok: false, message: NO_PERMISSION };
  const read = await readTemplateFiles(formData, MENTOR_TEMPLATES.map((t) => t.kind));
  if ("message" in read) return { ok: false, message: read.message };

  // One call per template; stop at the first failure so the message is accurate.
  for (const { kind, name, bytes } of read.files) {
    const result = await safeAction("add mentor template", () => addMentorTemplate(kind, { name, bytes }));
    revalidatePath(MENTORS_PATH);
    if (!result.ok) return result;
  }
  return { ok: true, data: undefined };
}
