/**
 * Cohorts (SA-12, Superadmin PRD §6.2; prototype `cohorts.html`, Screens 10, 10a–10c).
 *
 * Server Component: checks the role (Super Admin only, PRD §4.2), loads every cohort from
 * the API seam and hands them to the client view (table / cards, row menu, pop-ups).
 * The list is short (one cohort per programme run), so it is not paged.
 */
import type { Metadata } from "next";
import { CohortsView } from "@/components/cohorts/CohortsView";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { listCohorts } from "@/lib/cohorts";

export const metadata: Metadata = { title: "Cohorts" };

export default async function CohortsPage() {
  const session = await requireSection("cohorts"); // role check first
  const cohorts = await listCohorts();

  return <CohortsView cohorts={cohorts} canEdit={canEdit(session.role, "cohorts")} />;
}
