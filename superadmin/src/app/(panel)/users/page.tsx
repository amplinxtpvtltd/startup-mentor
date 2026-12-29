/**
 * Users (SA-30, Superadmin PRD §5; prototype `users.html`).
 *
 * One list of every Startup, Mentor and Investor: count cards, role tabs, search,
 * status / cohort filters, sort and paging. All filters live in the address
 * (`/users?role=mentor&status=pending&q=…&page=2`) and are applied by the server.
 *
 * Server Component: checks the role, reads the address, loads one page from the API
 * seam and turns each row's link into an address the signed-in role may open.
 */
import type { Metadata } from "next";
import { UsersView } from "@/components/users/UsersView";
import { canEdit, canView, type AdminRole } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { adminRoutes } from "@/lib/routes";
import { getUsersPage } from "@/lib/users/data";
import { parseUsersQuery, type UserLink, type UserListItem } from "@/lib/users/model";

export const metadata: Metadata = { title: "Users" };

/** The page behind "View" for one user, or null when the role cannot open that section. */
function viewHref(link: UserLink, role: AdminRole): string | null {
  if (!link) return null;
  switch (link.to) {
    case "application":
      return canView(role, "applications") ? adminRoutes.application(link.id) : null;
    case "mentor_review":
      return adminRoutes.mentorReview(link.id); // same section as Users
    case "mentor_monitoring":
      // A Reviewer has no Monitoring section: open the mentor's onboarding review instead, when there is one.
      if (canView(role, "monitoring")) return adminRoutes.mentorMonitoring(link.id);
      return link.reviewId ? adminRoutes.mentorReview(link.reviewId) : null;
    case "investors":
      return canView(role, "investors") ? adminRoutes.investorConnect : null;
  }
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSection("users");
  const query = parseUsersQuery(await searchParams);
  const data = await getUsersPage(query);

  const rows: UserListItem[] = data.rows.map(({ link, ...row }) => ({ ...row, viewHref: viewHref(link, session.role) }));

  return (
    <UsersView
      query={query}
      rows={rows}
      total={data.total}
      tabCounts={data.tabCounts}
      summary={data.summary}
      cohorts={data.cohorts}
      canEdit={canEdit(session.role, "users")}
      canAddInvestor={canEdit(session.role, "investors")}
      canOpenApplications={canView(session.role, "applications")}
      now={currentTime()}
    />
  );
}
