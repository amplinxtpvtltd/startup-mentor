"use client";

/**
 * Requests inbox view (SA-01; prototype `requests.html`, Screens 6, 6a–6d, E5).
 *
 * Layout:
 *  - title + one line; mobile-only search box (startup, mentor, investor);
 *  - tabs, one per request kind, with the pending count; a hint line under the tabs;
 *  - filters: inline bar on the website, "Filters" bottom sheet on mobile;
 *  - results (table / cards), empty inbox (E5) or "no match", and paging.
 *
 * State lives in the ADDRESS (`?tab=…&status=…&q=…&page=…`): every change calls
 * `router.replace` inside a transition and the server page sends the new list, so a
 * refresh or a shared link shows the same view. The list dims while it loads.
 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Pager } from "@/components/ui/Pager";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchBox } from "@/components/ui/SearchBox";
import type { RequestInbox, RequestQuery, RequestTab } from "@/lib/requests";
import { RequestFilters, type FilterPatch } from "./RequestFilters";
import { RequestResults } from "./RequestResults";
import { REQUESTS_PAGE_SIZE, REQUEST_TABS, SEARCH_MAX, requestsHref } from "./rules";

const PANEL_ID = "requests-panel";

export function RequestsInbox({ data, query, now }: { data: RequestInbox; query: RequestQuery; now: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // Mobile filters sheet open / closed.
  const [sheetOpen, setSheetOpen] = useState(false);

  const tabDef = REQUEST_TABS.find((t) => t.id === query.tab) ?? REQUEST_TABS[0];

  /** Goes to the same page with a changed query. Any filter change returns to page 1. */
  function navigate(next: Partial<RequestQuery>) {
    const merged: RequestQuery = { ...query, page: 1, ...next };
    startTransition(() => router.replace(requestsHref(merged), { scroll: false }));
  }

  /** Tab switch: keep the other filters, reset Status (its options depend on the tab), as the prototype. */
  function selectTab(tab: RequestTab) {
    navigate({ tab, status: null });
  }

  function applyFilter(patch: FilterPatch) {
    navigate(patch);
  }

  /** Clear filters: every drop-down back to All / Any time and the search emptied. */
  function clearFilters() {
    navigate({ status: null, days: null, startupId: null, mentorId: null, investorId: null, q: "" });
  }

  return (
    <div className="max-w-6xl">
      {/* Title area: the only place the page title appears. */}
      <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Requests inbox</h1>
      <p className="text-body-md text-on-surface-variant mt-1 mb-5">Review and decide every request from startups, mentors and investors.</p>

      {/* Mobile only: search by startup, mentor or investor name (server-side search). */}
      <SearchBox
        className="lg:hidden mb-4"
        value={query.q}
        onSearch={(q) => navigate({ q })}
        label="Search startup or mentor"
        placeholder="Search startup or mentor"
        maxLength={SEARCH_MAX}
      />

      {/* Tabs: one per request kind, with the pending count (hidden when 0, as the prototype). */}
      <Tabs
        label="Request types"
        panelId={PANEL_ID}
        value={query.tab}
        onChange={selectTab}
        items={REQUEST_TABS.map((t) => ({ value: t.id, label: t.label, count: data.pendingByTab[t.id] || undefined }))}
      />
      {/* Hint line: what the selected tab is for (helps a new admin). */}
      <p className="text-label-md lg:text-body-md text-primary-container mt-3 mb-4 lg:mb-5">{tabDef?.hint}</p>

      {/* Mobile only: opens the filters sheet. */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        aria-haspopup="dialog"
        className="lg:hidden w-full h-11 mb-4 rounded-lg border border-primary-container text-primary-container text-label-md flex items-center justify-center gap-2 hover:bg-primary-soft"
      >
        <Icon name="tune" size={18} />
        Filters
      </button>

      {/* Website: inline filter bar. */}
      <div className="hidden lg:block mb-5">
        <RequestFilters query={query} options={data.filterOptions} layout="bar" onChange={applyFilter} onClear={clearFilters} />
      </div>

      {/* Mobile: the same filters in a bottom sheet. Changes apply at once; "Show results" closes it. */}
      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filters">
        <div className="flex flex-col gap-4">
          <RequestFilters query={query} options={data.filterOptions} layout="sheet" onChange={applyFilter} onClear={clearFilters} />
          <button
            type="button"
            onClick={() => setSheetOpen(false)}
            className="h-12 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md"
          >
            Show results
          </button>
        </div>
      </Modal>

      {/* Results. Dimmed while the next list loads. */}
      <div aria-busy={isPending} className={`transition-opacity ${isPending ? "opacity-60" : ""}`}>
        {data.tabTotal === 0 ? (
          // Screen E5: this tab has no requests at all.
          <div id={PANEL_ID} role="tabpanel" className="bg-surface-card rounded-xl border border-border-subtle">
            <EmptyState icon="inbox" title="No pending requests" description="New requests from startups, mentors and investors appear here." />
          </div>
        ) : data.rows.length === 0 ? (
          // There are requests, but none fit the filters / search.
          <div id={PANEL_ID} role="tabpanel" className="bg-surface-card rounded-xl border border-border-subtle p-10 flex flex-col items-center text-center gap-3">
            <h2 className="text-title text-text-heading">No requests match these filters.</h2>
            <button
              type="button"
              onClick={clearFilters}
              className="h-11 px-4 rounded-lg border border-primary-container text-primary-container text-label-md hover:bg-primary-soft"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <RequestResults tab={query.tab} rows={data.rows} now={now} panelId={PANEL_ID} />
            {/* Paging: the shared footer hides itself when there is only one page. */}
            <Pager page={query.page} pageSize={REQUESTS_PAGE_SIZE} total={data.total} disabled={isPending} onPage={(page) => navigate({ page })} />
          </>
        )}
      </div>
    </div>
  );
}
