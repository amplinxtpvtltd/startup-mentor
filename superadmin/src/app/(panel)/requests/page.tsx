/**
 * Requests inbox (SA-01, Superadmin PRD §3 and §5; prototype `requests.html`, Screens 6, 6a–6d, E5).
 *
 * Server Component: checks the role, reads the tab, filters, search and page from the
 * address (`?tab=sessions&status=pending&q=…`), loads that page of requests from the API
 * seam and hands it to the client view. Filtering, search and paging happen on the server.
 *
 * No Accept / Reject here: decisions are made on the request detail page (SA-02).
 */
import type { Metadata } from "next";
import { RequestsInbox } from "@/components/requests/RequestsInbox";
import { SEARCH_MAX, parseTab, statusOptionsFor } from "@/components/requests/rules";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import { listRequests, type RequestQuery } from "@/lib/requests";

export const metadata: Metadata = { title: "Requests inbox" };

type SearchParams = Record<string, string | string[] | undefined>;

/** First value of a query parameter (`?a=1&a=2` → "1"). */
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Turns the raw address into a safe query. Unknown values are dropped (never passed on),
 * so a hand-edited address can only ever show a normal list.
 */
function parseQuery(sp: SearchParams): RequestQuery {
  const tab = parseTab(first(sp.tab));
  const status = first(sp.status);
  const days = first(sp.days);
  const id = (value: string | undefined) => (isRecordId(value) ? value : null);
  const page = Number(first(sp.page));
  return {
    tab,
    // Status must be one of the tab's statuses (offers have their own list).
    status: status && statusOptionsFor(tab).some((o) => o.value === status) ? status : null,
    days: days === "7" ? 7 : days === "30" ? 30 : null,
    startupId: id(first(sp.startup)),
    mentorId: id(first(sp.mentor)),
    investorId: id(first(sp.investor)),
    q: (first(sp.q) ?? "").trim().slice(0, SEARCH_MAX),
    page: Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1,
  };
}

export default async function RequestsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireSection("requests"); // role check first (Super Admin; Reviewer is PRD open question 4)
  const query = parseQuery(await searchParams);
  const data = await listRequests(query);

  return <RequestsInbox data={data} query={query} now={currentTime()} />;
}
