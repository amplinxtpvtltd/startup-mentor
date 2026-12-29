/**
 * Team and roles (SA-19 tab, Superadmin PRD §2.1, §2.2 invite flow, §6.9; prototype
 * `reports-settings.html`, Screen 27) — API seam. Server-only. Super Admin only.
 *
 * Data: database functions `admin_list_team`, `admin_add_team_member`, `admin_renew_team_invitation`,
 * `admin_change_role`, `admin_set_member_status` (Super Admin only, each writes its audit row). They refuse
 * a change to yourself and any change that would leave no active Super Admin.
 * The login account is created with the service-role key, because no signed-in person may do that. The
 * emailed link works once, for 48 hours; the database keeps only its hash.
 */
import { ROLE_LABEL } from "@/lib/auth/rbac";
import { authRoutes } from "@/lib/routes";
import { sendMail } from "@/lib/server/mailer";
import { hashToken, newToken } from "@/lib/server/tokens";
import { requiredSetting } from "@/lib/supabase/env";
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type { AdminRole } from "@/lib/auth/rbac";
import type { TeamMemberStatus } from "@/lib/status";

/** Active = can log in · Invited = has not set a password yet · Deactivated = cannot log in (labels: `@/lib/status`). */
export type { TeamMemberStatus };

export interface TeamMember {
  /** Same id as the session's `userId`, so the page can mark "(you)". */
  id: string;
  fullName: string;
  email: string;
  role: AdminRole;
  status: TeamMemberStatus;
}

/** "Send invitation": sent, or the email is already in the team / invited. */
export type InviteOutcome = "sent" | "email_taken";

/** Everyone who can sign in to the panel (or was invited), Super Admins first, then by name. */
export async function getTeam(): Promise<TeamMember[]> {
  const rows = must("admin_list_team", await (await createClient()).rpc("admin_list_team")) as {
    id: string; full_name: string; email: string; role: AdminRole; status: TeamMemberStatus;
  }[];
  return rows.map((r) => ({ id: r.id, fullName: r.full_name, email: r.email, role: r.role, status: r.status }));
}

/** Emails the link. When it cannot be sent, say so: the member is saved, and "Resend" sends a new link. */
async function sendInvitation(email: string, fullName: string, role: AdminRole, token: string): Promise<void> {
  const sent = await sendMail({
    template: "admin_invitation",
    to: email,
    subject: "You are invited to the AECO Collective panel",
    lines: [`Hello ${fullName},`, `You are invited to the AmpliNxt team panel as ${ROLE_LABEL[role]}.`, "Set your password to start. The link works once, for 48 hours."],
    button: { label: "Accept invitation", href: `${requiredSetting("ADMIN_SITE_URL")}${authRoutes.acceptInvite}?token=${token}` },
  });
  if (!sent) throw new Error("the invitation email could not be sent");
}

/** Creates the member and emails the 48 h invitation link. Writes the audit row. */
export async function inviteTeamMember(input: { fullName: string; email: string; role: AdminRole }): Promise<InviteOutcome> {
  const supabase = await createClient();
  // The account is made with the service key, so check the caller's role in the database FIRST.
  if (!must("is_super_admin", await supabase.rpc("is_super_admin"))) throw new Error("not_allowed");

  const email = input.email.trim().toLowerCase();
  const service = createServiceClient();
  // No password yet: nobody can log in until the person opens the link and sets one.
  const created = await service.auth.admin.createUser({ email, email_confirm: false });
  if (created.error) {
    if (created.error.code === "email_exists") return "email_taken";
    throw new Error(`createUser: ${created.error.message}`);
  }
  const token = newToken();
  const saved = await supabase.rpc("admin_add_team_member", {
    p_user_id: created.data.user.id, p_full_name: input.fullName, p_email: email, p_role: input.role, p_token_hash: hashToken(token),
  });
  if (saved.error) {
    // Do not leave a login account behind without a team member.
    await service.auth.admin.deleteUser(created.data.user.id);
    throw new Error(`admin_add_team_member: ${saved.error.message}`);
  }
  await sendInvitation(email, input.fullName, input.role, token);
  return "sent";
}

/** Changes a member's role (never the caller's own). Writes the audit row. */
export async function changeTeamRole(memberId: string, role: AdminRole): Promise<void> {
  must("admin_change_role", await (await createClient()).rpc("admin_change_role", { p_member_id: memberId, p_role: role }));
}

/** Deactivates (cannot log in) or activates a member (never the caller). Writes the audit row. */
export async function setTeamMemberActive(memberId: string, active: boolean): Promise<void> {
  must("admin_set_member_status", await (await createClient()).rpc("admin_set_member_status", { p_member_id: memberId, p_active: active }));
}

/** Sends a fresh 48 h invitation link to an Invited member. Writes the audit row. */
export async function resendInvitation(memberId: string): Promise<void> {
  const token = newToken();
  const rows = must("admin_renew_team_invitation", await (await createClient()).rpc("admin_renew_team_invitation", {
    p_member_id: memberId, p_token_hash: hashToken(token),
  })) as { email: string; full_name: string; role: AdminRole }[];
  const person = rows[0];
  if (person) await sendInvitation(person.email, person.full_name, person.role, token);
}
