/**
 * Users (SA-30, Superadmin PRD §5) — API seam. Server-only: import from server pages and actions only.
 *
 * Search, filters, sort and paging are all done by the database (the list can hold thousands of people).
 * The functions are in migration `20261229140000_admin_mentors_users.sql`. They run as the signed-in
 * team member, check the role themselves and write the audit rows.
 *
 *  - getUsersPage       `admin_users_page`.
 *  - changeUsersStatus  `admin_set_user_status`, then the login itself is closed or opened with the secret key.
 *  - exportUsers        `admin_export_users` (the export is logged, PRD §9).
 *  - createInvestor     the same code as Investor Connect → Add investor (`@/lib/investors`).
 */
import { addInvestor } from "@/lib/investors";
import { mailAccountChanges, mailOnboardingDecision } from "@/lib/mentors/mails";
import { must, toMs } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type { UserLink, UserRole, UserStatus, UserSummary, UsersPage, UsersQuery, UserTabCounts } from "./model";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** One person as `admin_users_page` returns them. */
interface DbUser {
  id: string;
  role: UserRole;
  full_name: string;
  organisation: string;
  email: string;
  cohort_name: string | null;
  status: UserStatus;
  created_at: string;
  can_change: boolean;
  can_approve: boolean;
  application_id: string | null;
  review_id: string | null;
  mentor_id: string | null;
  mentor_open: boolean;
}

/** The record behind "View". Null = nothing to open yet (e.g. a startup that has not applied). */
function linkOf(u: DbUser): UserLink {
  if (u.role === "investor") return { to: "investors" };
  if (u.role === "startup") return u.application_id ? { to: "application", id: u.application_id } : null;
  if (u.mentor_open && u.mentor_id) return { to: "mentor_monitoring", id: u.mentor_id, reviewId: u.review_id };
  return u.review_id ? { to: "mentor_review", id: u.review_id } : null;
}

/** One page of the Users list with its counts. */
export async function getUsersPage(query: UsersQuery): Promise<UsersPage> {
  const data = must("admin_users_page", await (await createClient()).rpc("admin_users_page", {
    p_role: query.role,
    p_status: query.status,
    p_cohort: query.cohort && UUID.test(query.cohort) ? query.cohort : null, // a hand-typed id must not become an error page
    p_sort: query.sort,
    p_q: query.q,
    p_page: query.page,
    p_size: query.size,
  })) as { total: number; tabs: UserTabCounts; summary: UserSummary; cohorts: { id: string; name: string }[]; rows: DbUser[] };

  return {
    total: data.total,
    tabCounts: data.tabs,
    summary: data.summary,
    cohorts: data.cohorts,
    rows: data.rows.map((u) => ({
      id: u.id,
      role: u.role,
      fullName: u.full_name,
      organisation: u.organisation,
      email: u.email,
      cohortName: u.cohort_name,
      status: u.status,
      joinedAt: toMs(u.created_at),
      canChange: u.can_change,
      canApprove: u.can_approve,
      link: linkOf(u),
    })),
  };
}

/** The three changes the list offers (row menu and bulk bar). */
export type UserStatusChange = "approve" | "block" | "unblock";

/** How many users changed, and how many were skipped because the move was not valid for them. */
export interface StatusChangeResult {
  changed: number;
  skipped: number;
}

/** About 100 years: Supabase Auth has no "for ever". */
const BAN_FOREVER = "876000h";

/** Approve / Block / Unblock one or more users. The database changes all of them in one transaction. */
export async function changeUsersStatus(ids: readonly string[], change: UserStatusChange): Promise<StatusChangeResult> {
  const known = ids.filter((id) => UUID.test(id));
  if (known.length === 0) return { changed: 0, skipped: ids.length };

  const people = must("admin_set_user_status", await (await createClient()).rpc("admin_set_user_status", {
    p_ids: known, p_change: change,
  })) as { id: string; email: string; full_name: string; role: UserRole; changed: boolean; blocked: boolean }[];

  // Access already follows the database. This also closes (or opens) the login itself. It runs for everyone
  // in the answer, not only for changed people: pressing Block again repairs a call that failed the first time.
  if (change !== "approve") {
    const service = createServiceClient();
    const answers = await Promise.all(
      people.map((p) => service.auth.admin.updateUserById(p.id, { ban_duration: p.blocked ? BAN_FOREVER : "none" })),
    );
    const failed = answers.find((answer) => answer.error);
    if (failed?.error) throw new Error(`updateUserById: ${failed.error.message}`);
  }

  // Emails go out after the answer. An approved mentor gets the same welcome email as in Mentors → Approve.
  const changed = people.filter((p) => p.changed).map((p) => ({ name: p.full_name, email: p.email, role: p.role }));
  const welcomed = change === "approve" ? changed.filter((p) => p.role === "mentor") : [];
  for (const mentor of welcomed) mailOnboardingDecision(mentor, "approve");
  const others = changed.filter((p) => !welcomed.includes(p));
  if (others.length > 0) mailAccountChanges(others, change);

  return { changed: changed.length, skipped: ids.length - changed.length };
}

/** One exported line. Built from the server's own data, never from what the browser sent. */
export interface UserExportRow {
  fullName: string;
  role: UserRole;
  organisation: string;
  email: string;
  cohortName: string | null;
  status: UserStatus;
}

/** Rows for "Export CSV" (the database writes the audit row). */
export async function exportUsers(ids: readonly string[]): Promise<UserExportRow[]> {
  const rows = must("admin_export_users", await (await createClient()).rpc("admin_export_users", {
    p_ids: ids.filter((id) => UUID.test(id)),
  })) as { full_name: string; role: UserRole; organisation: string; email: string; cohort_name: string | null; status: UserStatus }[];
  return rows.map((r) => ({ fullName: r.full_name, role: r.role, organisation: r.organisation, email: r.email, cohortName: r.cohort_name, status: r.status }));
}

export interface NewInvestor {
  fullName: string;
  firm: string;
  email: string;
}

/** Adds an investor (Super Admin only). `email_taken` = the email already belongs to someone in Users. */
export async function createInvestor(input: NewInvestor): Promise<{ status: "created"; id: string } | { status: "email_taken" }> {
  const added = await addInvestor(input);
  return added.ok ? { status: "created", id: added.id } : { status: "email_taken" };
}
