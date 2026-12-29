/**
 * Who may open the Mentor joining pages (onboarding wizard, approval status). Server only.
 *
 * The portal pages have their own check (`getPortalSession`). These pages sit before approval, so they need this one.
 * The status always comes from the database; every function a page calls checks it again.
 */
import { cache } from "react";
import { redirect } from "next/navigation";
import { isRole } from "@/lib/auth/role";
import { dashboardPath, loginPath } from "@/lib/auth/routes";
import { getPortalSession } from "@/lib/portal/session";
import { mentorRoutes } from "@/lib/portal/routes";
import type { MentorAccess } from "@/lib/portal/types";
import { createClient } from "@/lib/supabase/server";

export type MentorStatus = "onboarding" | "pending_approval" | "changes_requested" | "not_approved" | "active" | "association_ended" | "blocked";

/** The signed-in mentor's id, profile row and status. Anyone else is sent to their own place. One load per request. */
export const getMentorAccount = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(loginPath("mentor"));
  const [profile, mentor] = await Promise.all([
    supabase.from("profiles").select("role, status, full_name, email, phone, phone_verified_at").eq("id", auth.user.id).maybeSingle(),
    supabase.from("mentors").select("status").eq("profile_id", auth.user.id).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (mentor.error) throw mentor.error;
  if (!profile.data || profile.data.status !== "active" || !isRole(profile.data.role)) redirect(loginPath("mentor"));
  if (profile.data.role !== "mentor") redirect(dashboardPath(profile.data.role));
  // No mentors row yet: the first saved draft creates it.
  return { userId: auth.user.id, profile: profile.data, status: (mentor.data?.status ?? "onboarding") as MentorStatus };
});

/** Where each status belongs. */
const HOME: Record<MentorStatus, string> = {
  onboarding: mentorRoutes.onboarding,
  changes_requested: mentorRoutes.approvalStatus,
  pending_approval: mentorRoutes.approvalStatus,
  not_approved: mentorRoutes.approvalStatus,
  active: mentorRoutes.dashboard,
  association_ended: mentorRoutes.associationEnded,
  blocked: loginPath("mentor"),
};

/** The wizard is open while onboarding, and while fixing what AmpliNxt asked for. */
export async function requireWizard(): Promise<void> {
  const { status } = await getMentorAccount();
  if (status !== "onboarding" && status !== "changes_requested") redirect(HOME[status]);
}

/** The approval status page is open from the first submit until the approval. */
export async function requireApprovalPage(): Promise<void> {
  const { status } = await getMentorAccount();
  if (HOME[status] !== mentorRoutes.approvalStatus) redirect(HOME[status]);
}

/** Portal pages that belong to one access state: the dashboard and Find startups (active), Association ended (ended). */
export async function requireMentorAccess(access: MentorAccess): Promise<void> {
  const session = await getPortalSession("mentor");
  if (session.access !== access) redirect(access === "active" ? mentorRoutes.associationEnded : mentorRoutes.dashboard);
}
