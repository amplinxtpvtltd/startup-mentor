/**
 * Add mentor (Superadmin PRD §6.4 "Add mentor (direct)"; prototype `add-mentor.html`).
 *
 * Full-page wizard that mirrors mentor registration, filled in by the Super Admin / Reviewer:
 * Personal · Professional · Expertise · Documents · Review & create. The mentor is Active at once
 * and the sign-in details are shown once.
 *
 * Server Component: role check (only roles that may edit Users; others go back to Mentors),
 * and the admin-managed innovation domain list for Step 3.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/mentors/DetailParts";
import { AddMentorWizard } from "@/components/mentors/wizard/AddMentorWizard";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { getAddMentorOptions } from "@/lib/mentors/accounts";
import { adminRoutes } from "@/lib/routes";

export const metadata: Metadata = { title: "Add mentor" };

export default async function AddMentorPage() {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) redirect(adminRoutes.mentors());
  const options = await getAddMentorOptions();

  return (
    <div className="max-w-3xl">
      <BackLink href={adminRoutes.mentors()} />
      <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Add mentor</h1>
      <p className="text-body-md text-on-surface-variant mt-1">Fill in the mentor&apos;s registration for them. The mentor is active as soon as you create them.</p>
      <AddMentorWizard domains={options.domains} />
    </div>
  );
}
