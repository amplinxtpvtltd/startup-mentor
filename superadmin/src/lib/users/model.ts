/**
 * Users (SA-30, Superadmin PRD §5) — types, labels and address helpers.
 *
 * Pure module (no server code), so both the server page and the client list can
 * import it. The data functions live in `./data.ts` (server-only API seam).
 */
import type { BadgeTone } from "@/components/ui/Badge";
import { daysUntilIst } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import type { UserStatus } from "@/lib/status";

/** The three kinds of people in the Users list. Values match `profiles.role` in the database. */
export type UserRole = "startup" | "mentor" | "investor";
export const USER_ROLES: readonly UserRole[] = ["startup", "mentor", "investor"];

/** Singular label + pill colour per role (prototype: Startup blue, Mentor grey, Investor amber). */
export const USER_ROLE: Record<UserRole, { label: string; plural: string; tone: BadgeTone; icon: string }> = {
  startup: { label: "Startup", plural: "Startups", tone: "blue", icon: "rocket_launch" },
  mentor: { label: "Mentor", plural: "Mentors", tone: "grey", icon: "supervisor_account" },
  investor: { label: "Investor", plural: "Investors", tone: "amber", icon: "handshake" },
};

/** Account status shown in Users (labels and colours: `USER_STATUS` in `@/lib/status`). */
export type { UserStatus };
export const USER_STATUSES: readonly UserStatus[] = ["active", "pending", "blocked"];

/** Sort options, in the order of the drop-down. */
export type UserSort = "new" | "old" | "az";
export const USER_SORTS: ReadonlyArray<{ value: UserSort; label: string }> = [
  { value: "new", label: "Newest first" },
  { value: "old", label: "Oldest first" },
  { value: "az", label: "Name A–Z" },
];

/** Rows per page offered in the footer. */
export const PAGE_SIZES = [10, 25, 50] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

/** Longest search text sent to the server (a huge paste is cut, not sent). */
export const SEARCH_MAX = 100;

/** Where "View" on a row goes. The server says which record backs the user. */
export type UserLink =
  | { to: "application"; id: string }
  | { to: "mentor_review"; id: string }
  | { to: "mentor_monitoring"; id: string; /** The mentor's onboarding, for roles without Monitoring. */ reviewId: string | null }
  | { to: "investors" }
  | null;

/** One row of the Users list, as the server returns it. */
export interface UserRow {
  id: string;
  role: UserRole;
  fullName: string;
  /** Startup name, mentor designation / organisation, or investor firm. */
  organisation: string;
  email: string;
  /** Startups only; null for mentors and investors. */
  cohortName: string | null;
  status: UserStatus;
  /** When the account was created (ms, UTC). */
  joinedAt: number;
  /** May this admin change the person? (Investors: Super Admin only. The database checks it again.) */
  canChange: boolean;
  /** Is there something to approve now? (A mentor who has not submitted yet is Pending, but not ready.) */
  canApprove: boolean;
  link: UserLink;
}

/** A row ready for the screen: the page has already turned `link` into an address the role may open. */
export interface UserListItem extends Omit<UserRow, "link"> {
  viewHref: string | null;
}

/** The count cards. Counts come from ALL users, never from the current filter. */
export interface UserSummary {
  total: number;
  startups: number;
  mentors: number;
  investors: number;
  pending: number;
  blocked: number;
}

/** Tab counts: users matching search / status / cohort, per role ("all" = every role). */
export type UserTabCounts = Record<"all" | UserRole, number>;

export interface CohortOption {
  id: string;
  name: string;
}

/** Everything the list needs for one address (one call to the server). */
export interface UsersPage {
  rows: UserRow[];
  /** Rows matching the filters, across all pages. */
  total: number;
  tabCounts: UserTabCounts;
  summary: UserSummary;
  cohorts: CohortOption[];
}

/** Filters, sort and page, read from the address (`/users?role=mentor&status=pending&page=2`). */
export interface UsersQuery {
  role: UserRole | null;
  status: UserStatus | null;
  cohort: string | null;
  sort: UserSort;
  q: string;
  page: number;
  size: PageSize;
}

export const DEFAULT_USERS_QUERY: UsersQuery = { role: null, status: null, cohort: null, sort: "new", q: "", page: 1, size: 10 };

/** First value of a search param (Next.js gives string | string[] | undefined). */
function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/**
 * Reads the address safely: unknown values fall back to the default, so a hand-edited
 * address can never send odd values to the server.
 */
export function parseUsersQuery(params: Record<string, string | string[] | undefined>): UsersQuery {
  const role = first(params.role);
  const status = first(params.status);
  const cohort = first(params.cohort);
  const sort = first(params.sort);
  const page = Number.parseInt(first(params.page), 10);
  const size = Number.parseInt(first(params.size), 10);
  return {
    role: (USER_ROLES as readonly string[]).includes(role) ? (role as UserRole) : null,
    status: (USER_STATUSES as readonly string[]).includes(status) ? (status as UserStatus) : null,
    cohort: isRecordId(cohort) ? cohort : null,
    sort: USER_SORTS.some((s) => s.value === sort) ? (sort as UserSort) : "new",
    q: first(params.q).trim().slice(0, SEARCH_MAX),
    page: Number.isFinite(page) && page >= 1 && page <= 10_000 ? page : 1,
    size: (PAGE_SIZES as readonly number[]).includes(size) ? (size as PageSize) : 10,
  };
}

/** Builds `/users?…` with only the values that differ from the defaults (short, shareable addresses). */
export function usersQueryString(query: UsersQuery): string {
  const params = new URLSearchParams();
  if (query.role) params.set("role", query.role);
  if (query.status) params.set("status", query.status);
  if (query.cohort) params.set("cohort", query.cohort);
  if (query.sort !== "new") params.set("sort", query.sort);
  if (query.q) params.set("q", query.q);
  if (query.page > 1) params.set("page", String(query.page));
  if (query.size !== 10) params.set("size", String(query.size));
  const text = params.toString();
  return text ? `?${text}` : "";
}

/**
 * "Today", "1 day ago", "12 days ago" (prototype wording), counted in IST calendar days.
 * `now` comes from the server page so server and browser print the same text.
 */
export function daysAgoLabel(ms: number, now: number, lowercase = false): string {
  const days = Math.max(0, -daysUntilIst(ms, now));
  if (days === 0) return lowercase ? "today" : "Today";
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

