"use server";

/**
 * Team and roles actions (SA-19 tab; PRD §2.1, §2.2 invite flow, §6.9, §9).
 * Super Admin only: `requireSection("reports")` + `canEdit` + `canSeeTeamAndAudit`.
 *
 *  - Send invitation: name 2–80 characters, valid email, one of the three roles. The Edge
 *    Function creates the member and emails a one-time link valid 48 hours.
 *  - Change role / Deactivate / Activate / Resend invitation: never on your own account
 *    (checked here AND in the database, which also keeps at least one active Super Admin).
 * Every change writes an audit row in the database (role change, deactivate, invite...).
 */
import { revalidatePath } from "next/cache";
import { canEdit, canSeeTeamAndAudit, type AdminRole } from "@/lib/auth/rbac";
import { requireSection, type AdminSession } from "@/lib/auth/session";
import { safeAction, type ActionResult } from "@/lib/backend";
import { changeTeamRole, inviteTeamMember, resendInvitation, setTeamMemberActive } from "@/lib/reports/team";
import { adminRoutes } from "@/lib/routes";
import { isValidEmail, isValidName } from "@/lib/validation";
import { EMAIL_MAX, isAdminRole } from "@/components/reports/reportRules";
import { isRecordId } from "@/lib/ids";

type Gate = { ok: true; session: AdminSession } | { ok: false; result: ActionResult };

/** Role gate shared by every team action: Super Admin only (hidden tab AND server refusal). */
async function superAdminOnly(): Promise<Gate> {
  const session = await requireSection("reports");
  if (!canEdit(session.role, "reports") || !canSeeTeamAndAudit(session.role)) {
    return { ok: false, result: { ok: false, message: "You do not have permission to do this." } };
  }
  return { ok: true, session };
}

/** Checks the target id and refuses changes to the signer's own account. */
function checkTarget(session: AdminSession, memberId: unknown): ActionResult | null {
  if (!isRecordId(memberId)) return { ok: false, message: "This team member was not found. Refresh the page." };
  if (memberId === session.userId) return { ok: false, message: "You cannot change your own role or access." };
  return null;
}

/** Refreshes the Team tab (and the audit log, which gets a new row). */
function refresh(): void {
  revalidatePath(adminRoutes.reports());
}

/** "Send invitation" in the Add team member pop-up. */
export async function inviteTeamMemberAction(input: { fullName: unknown; email: unknown; role: unknown }): Promise<ActionResult> {
  const gate = await superAdminOnly();
  if (!gate.ok) return gate.result;

  const fullName = typeof input?.fullName === "string" ? input.fullName.trim() : "";
  const email = typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
  const fieldErrors: Record<string, string> = {};
  if (!isValidName(fullName)) fieldErrors.fullName = "Enter a name (2 to 80 characters).";
  if (!isValidEmail(email) || email.length > EMAIL_MAX) fieldErrors.email = "Enter a valid email address.";
  if (!isAdminRole(input?.role)) fieldErrors.role = "Choose a role.";
  if (Object.keys(fieldErrors).length > 0) return { ok: false, message: "Check the highlighted fields.", fieldErrors };
  const role = input.role as AdminRole;

  const result = await safeAction("inviteTeamMember", () => inviteTeamMember({ fullName, email, role }));
  if (!result.ok) return result;
  if (result.data === "email_taken") {
    const message = "This email is already in the team.";
    return { ok: false, message, fieldErrors: { email: message } };
  }
  refresh();
  return { ok: true, data: undefined };
}

/** "Save role" in the Change role pop-up. */
export async function changeTeamRoleAction(memberId: string, role: string): Promise<ActionResult> {
  const gate = await superAdminOnly();
  if (!gate.ok) return gate.result;
  const refused = checkTarget(gate.session, memberId);
  if (refused) return refused;
  if (!isAdminRole(role)) return { ok: false, message: "Choose a role." };

  const result = await safeAction("changeTeamRole", () => changeTeamRole(memberId, role));
  if (result.ok) refresh();
  return result;
}

/** "Deactivate" (after the confirm pop-up) or "Activate" from the row menu. */
export async function setTeamMemberActiveAction(memberId: string, active: boolean): Promise<ActionResult> {
  const gate = await superAdminOnly();
  if (!gate.ok) return gate.result;
  const refused = checkTarget(gate.session, memberId);
  if (refused) return refused;
  if (typeof active !== "boolean") return { ok: false, message: "Something went wrong. Please try again." };

  const result = await safeAction("setTeamMemberActive", () => setTeamMemberActive(memberId, active));
  if (result.ok) refresh();
  return result;
}

/** "Resend invitation" (Invited members only; the database checks the status). */
export async function resendInvitationAction(memberId: string): Promise<ActionResult> {
  const gate = await superAdminOnly();
  if (!gate.ok) return gate.result;
  const refused = checkTarget(gate.session, memberId);
  if (refused) return refused;

  const result = await safeAction("resendInvitation", () => resendInvitation(memberId));
  if (result.ok) refresh();
  return result;
}
