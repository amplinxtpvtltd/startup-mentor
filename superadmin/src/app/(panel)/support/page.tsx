/**
 * Support inbox (SA-05, Superadmin PRD §3 + §5; prototype `support.html`, Screen 25).
 *
 * Server Component: checks the role (Super Admin only, PRD §4.2), reads the filters from the
 * address (`?status=open&role=mentor&page=2`), and loads that page of messages from the API
 * seam (filtering, sorting and paging happen on the server). `SupportInbox` draws the
 * website table / mobile cards and changes the filters.
 */
import type { Metadata } from "next";
import { SupportInbox } from "@/components/support/SupportInbox";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { SUPPORT_PAGE_SIZE, getSupportMessages } from "@/lib/support";
import { parseSupportFilters } from "@/components/support/supportRules";

export const metadata: Metadata = { title: "Support inbox" };

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; role?: string | string[]; page?: string | string[] }>;
}) {
  const session = await requireSection("support"); // role check first
  const filters = parseSupportFilters(await searchParams);
  const data = await getSupportMessages(filters);

  return (
    <SupportInbox
      rows={data.rows}
      total={data.total}
      pageSize={SUPPORT_PAGE_SIZE}
      filters={filters}
      canReply={canEdit(session.role, "support")}
      now={currentTime()}
    />
  );
}
