"use client";

import { useState } from "react";
import { saveTemplatesAction } from "@/app/(panel)/applications/onboarding/actions";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { Pager } from "@/components/ui/Pager";
import { SearchBox } from "@/components/ui/SearchBox";
import { SEARCH_MAX } from "@/lib/applications/rules";
import { ONBOARDING_DOC_KINDS, ONBOARDING_DOC_NAME, PAGE_SIZE, type ApplicationsTab, type ApplicationsTabData, type CohortOption, type DomainOption, type ListQuery, type TabCounts } from "@/lib/applications/types";
import { ApplicationsList } from "./ApplicationsList";
import { FinalList } from "./FinalList";
import { DesktopFilters, FiltersSheet, activeFilterCount, filtersFor } from "./ListFilters";
import { OnboardingList } from "./OnboardingList";
import { ProfileEditsList } from "./ProfileEditsList";
import { RoundsList } from "./RoundsList";
import { TemplatesModal } from "./TemplatesModal";
import { useListNav } from "./useListNav";

/**
 * Applications page body (SA-13 Screens 11–15; prototype `applications.html`).
 *
 * Title + purpose line, startup search, five section tabs with counts, a one-line hint for the
 * open tab, the tab's filters, its list (website table / phone cards) and the pager.
 * Tab, search, filters and page live in the address; the server page loads that slice and
 * passes it in as `data`. While a new slice loads, the panel dims (`pending`).
 */

/** Tab names, in order. */
const TAB_LABEL: Record<ApplicationsTab, string> = {
  applications: "Applications",
  "selection-rounds": "Selection rounds",
  "final-decision": "Final decision",
  "profile-edits": "Profile edits",
  onboarding: "Onboarding",
};

/** What each tab is for, so a new admin knows what to do here (prototype wording). */
const TAB_HINT: Record<ApplicationsTab, string> = {
  applications: "Startups that applied. Review the details and documents, then shortlist, request missing documents or reject.",
  "selection-rounds": "Shortlisted startups. Schedule the primary and secondary rounds, then record who qualified.",
  "final-decision": "Startups that qualified in both rounds. Choose Selected, Waitlisted or Not selected. The startup is notified.",
  "profile-edits": "Startups need approval to change their name, category, stage or company documents.",
  onboarding: "Selected startups sign two documents. Verify them to unlock the full portal.",
};

/** Count shown next to a tab (only when above zero, as in the prototype). */
function countFor(tab: ApplicationsTab, counts: TabCounts): number | undefined {
  const n = tab === "applications" ? counts.newApplications : tab === "profile-edits" ? counts.pendingProfileEdits : tab === "onboarding" ? counts.pendingVerification : 0;
  return n > 0 ? n : undefined;
}

export function ApplicationsView({
  data,
  query,
  counts,
  cohorts,
  domains,
  defaultCohortId,
  effectiveCohortId,
  canEdit,
  now,
}: {
  data: ApplicationsTabData;
  query: ListQuery;
  counts: TabCounts;
  cohorts: CohortOption[];
  domains: DomainOption[];
  /** The cohort marked Default on the Cohorts page (if any). */
  defaultCohortId: string | undefined;
  /** Cohort the Selection rounds / Final decision lists are showing. */
  effectiveCohortId: string | undefined;
  canEdit: boolean;
  now: number;
}) {
  const tab = data.tab;
  const nav = useListNav(tab, query);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const defs = filtersFor(tab, cohorts, domains);
  const activeCount = activeFilterCount(defs, query, defaultCohortId);
  const filtered = activeCount > 0 || !!query.q;

  /** "Clear filters": back to the tab's defaults and no search. */
  function clearAll() {
    nav.update({ cohort: undefined, status: undefined, domain: undefined, decision: undefined, q: undefined });
  }

  return (
    <div className="max-w-5xl">
      {/* Title row. Website + Onboarding tab: "Upload document templates" on the right. */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Applications</h1>
          <p className="text-body-md text-on-surface-variant mt-1">Review startup applications, run selection rounds and decide.</p>
        </div>
        {tab === "onboarding" && canEdit && (
          <button
            type="button"
            onClick={() => setTemplatesOpen(true)}
            className="hidden lg:inline-flex shrink-0 h-11 px-5 items-center rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md whitespace-nowrap"
          >
            Upload document templates
          </button>
        )}
      </div>

      {/* Search by startup name (server-side; the box follows the address when it changes elsewhere). */}
      <SearchBox
        className="mt-4 lg:max-w-sm"
        value={query.q ?? ""}
        onSearch={(q) => nav.update({ q: q || undefined })}
        label="Search startup"
        placeholder="Search startup"
        maxLength={SEARCH_MAX}
      />

      <div className="mt-5">
        <Tabs
          label="Application sections"
          items={(Object.keys(TAB_LABEL) as ApplicationsTab[]).map((value) => ({ value, label: TAB_LABEL[value], count: countFor(value, counts) }))}
          value={tab}
          onChange={nav.switchTab}
          panelId="applications-panel"
        />
      </div>
      <p className="text-label-md lg:text-body-md text-primary-container mt-3">{TAB_HINT[tab]}</p>

      {/* Phones: Filters button (tabs without filters hide it). */}
      {defs.length > 0 && (
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="lg:hidden mt-4 w-full h-11 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md inline-flex items-center justify-center gap-2"
        >
          <Icon name="tune" size={18} />
          Filters
          {activeCount > 0 && (
            <span className="min-w-5 h-5 px-1.5 rounded-full bg-primary-container text-on-primary text-label-sm inline-flex items-center justify-center">
              <span className="sr-only">, active: </span>
              {activeCount}
            </span>
          )}
        </button>
      )}

      <div id="applications-panel" role="tabpanel" aria-busy={nav.pending} className={`transition-opacity ${nav.pending ? "opacity-60" : ""}`}>
        {defs.length > 0 && (
          <DesktopFilters
            defs={defs}
            query={query}
            effectiveCohort={effectiveCohortId}
            onChange={nav.update}
            onClear={clearAll}
            showClear={tab === "applications"}
          />
        )}

        {data.tab === "applications" && <ApplicationsList list={data.list} now={now} filtered={filtered} onClear={clearAll} />}
        {data.tab === "selection-rounds" && <RoundsList list={data.list} canEdit={canEdit} now={now} searched={!!query.q} />}
        {data.tab === "final-decision" && <FinalList list={data.list} canEdit={canEdit} now={now} filtered={!!query.q || !!query.decision} />}
        {data.tab === "profile-edits" && <ProfileEditsList list={data.list} now={now} searched={!!query.q} />}
        {data.tab === "onboarding" && <OnboardingList list={data.list} canEdit={canEdit} searched={!!query.q} onOpenTemplates={() => setTemplatesOpen(true)} />}

        <Pager page={query.page} pageSize={PAGE_SIZE} total={data.list.total} onPage={(page) => nav.update({ page })} disabled={nav.pending} />
      </div>

      {defs.length > 0 && (
        <FiltersSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          defs={defs}
          query={query}
          effectiveCohort={effectiveCohortId}
          onApply={nav.update}
          onClear={clearAll}
        />
      )}
      {data.tab === "onboarding" && (
        <TemplatesModal
          open={templatesOpen}
          onClose={() => setTemplatesOpen(false)}
          description="Startups download these documents, sign them and upload the signed copies."
          docs={ONBOARDING_DOC_KINDS.map((kind) => ({ kind, name: ONBOARDING_DOC_NAME[kind] }))}
          templates={data.templates}
          onSave={saveTemplatesAction}
        />
      )}
    </div>
  );
}
