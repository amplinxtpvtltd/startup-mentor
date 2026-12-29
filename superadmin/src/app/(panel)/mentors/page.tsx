/**
 * Mentors (SA-14, Superadmin PRD §6.4; prototype `mentors.html`, Screens 16–18).
 *
 * Tabs Invite · Approve · Association, kept in the address (`/mentors?tab=approve`).
 * The server loads only the open tab's list (search `q` and `page` also from the address),
 * plus the pending counts shown on the tabs.
 *
 * Server Component: role check first (section "users"); buttons that change data are
 * shown only to roles that may edit.
 */
import type { Metadata } from "next";
import { MentorsView, type MentorsTabData } from "@/components/mentors/MentorsView";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { getMentorTabCounts, listMentorApprovals, listMentorAssociations, listMentorInvites } from "@/lib/mentors/data";
import { parseMentorsTab } from "@/lib/mentors/model";
import { getMentorTemplates } from "@/lib/mentors/templates";
import { SEARCH_MAX } from "@/lib/users/model";

export const metadata: Metadata = { title: "Mentors" };

/** Rows per page on every tab. */
const PAGE_SIZE = 20;

type Params = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function MentorsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await requireSection("users");
  const params = await searchParams;
  const tab = parseMentorsTab(first(params.tab));
  const q = first(params.q).trim().slice(0, SEARCH_MAX);
  const pageNumber = Number.parseInt(first(params.page), 10);
  const page = Number.isFinite(pageNumber) && pageNumber >= 1 && pageNumber <= 10_000 ? pageNumber : 1;
  const query = { q, page, size: PAGE_SIZE };

  // Counts and the open tab's rows load at the same time.
  const [counts, data] = await Promise.all([
    getMentorTabCounts(),
    ((): Promise<MentorsTabData> => {
      if (tab === "approve") return Promise.all([listMentorApprovals(query), getMentorTemplates()]).then(([r, templates]) => ({ tab, templates, ...r }));
      if (tab === "association") return listMentorAssociations(query).then((r) => ({ tab, ...r }));
      return listMentorInvites(query).then((r) => ({ tab: "invite" as const, ...r }));
    })(),
  ]);

  return <MentorsView data={data} q={q} page={page} pageSize={PAGE_SIZE} counts={counts} canEdit={canEdit(session.role, "users")} now={currentTime()} />;
}
