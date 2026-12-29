/**
 * Applications (SA-13, Superadmin PRD §6.3; prototype `applications.html`, Screens 11–15).
 *
 * Server Component: checks the role, reads tab / search / filters / page from the address,
 * loads that one slice from the API seam (filtering and paging happen on the server) and
 * hands it to the client view. Tabs: Applications · Selection rounds · Final decision ·
 * Profile edits · Onboarding (`?tab=selection-rounds` etc., see `adminRoutes.applications`).
 *
 * Super Admin and Reviewer may act here (RBAC `applications` = edit); other roles are sent to
 * "No access" by `requireSection`.
 */
import type { Metadata } from "next";
import { ApplicationsView } from "@/components/applications/ApplicationsView";
import { getOnboardingTemplates, listOnboarding } from "@/lib/applications/onboarding";
import { listProfileEdits } from "@/lib/applications/profileEdits";
import { getApplicationFilterOptions, getApplicationTabCounts, listApplications } from "@/lib/applications/review";
import { listFinalDecisions, listSelectionRounds } from "@/lib/applications/rounds";
import { parseCohort, parseDecision, parseDomain, parsePage, parseReviewStatus, parseSearch, parseTab } from "@/lib/applications/rules";
import type { ApplicationsTab, ApplicationsTabData, CohortOption, DomainOption, ListQuery } from "@/lib/applications/types";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";

export const metadata: Metadata = { title: "Applications" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Tabs whose filters need the cohort and domain lists. */
const TABS_WITH_FILTERS: readonly ApplicationsTab[] = ["applications", "selection-rounds", "final-decision"];

/** Loads the open tab's list (one page) for the given query. */
async function loadTab(tab: ApplicationsTab, query: ListQuery, cohortId: string | undefined): Promise<ApplicationsTabData> {
  switch (tab) {
    case "selection-rounds":
      return { tab, list: await listSelectionRounds({ cohortId, q: query.q, page: query.page }) };
    case "final-decision":
      return { tab, list: await listFinalDecisions({ cohortId, decision: query.decision, q: query.q, page: query.page }) };
    case "profile-edits":
      return { tab, list: await listProfileEdits({ q: query.q, page: query.page }) };
    case "onboarding": {
      const [list, templates] = await Promise.all([listOnboarding({ q: query.q, page: query.page }), getOnboardingTemplates()]);
      return { tab, list, templates };
    }
    default:
      return {
        tab: "applications",
        list: await listApplications({ cohortId: query.cohort, status: query.status, domain: query.domain, q: query.q, page: query.page }),
      };
  }
}

export default async function ApplicationsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireSection("applications"); // role check first
  const params = await searchParams;

  // Every value from the address is checked; anything odd is ignored (never sent to the server).
  const tab = parseTab(params.tab);
  const query: ListQuery = {
    q: parseSearch(params.q),
    page: parsePage(params.page),
    cohort: parseCohort(params.cohort),
    status: tab === "applications" ? parseReviewStatus(params.status) : undefined,
    domain: tab === "applications" ? parseDomain(params.domain) : undefined,
    decision: tab === "final-decision" ? parseDecision(params.decision) : undefined,
  };

  const needsOptions = TABS_WITH_FILTERS.includes(tab);
  const [counts, options] = await Promise.all([
    getApplicationTabCounts(),
    needsOptions ? getApplicationFilterOptions() : Promise.resolve({ cohorts: [] as CohortOption[], domains: [] as DomainOption[] }),
  ]);

  // Selection rounds and Final decision show one cohort: the chosen one, else the default
  // cohort (Cohorts page), else the first cohort.
  const defaultCohortId = options.cohorts.find((c) => c.isDefault)?.id;
  const chosenCohort = query.cohort && options.cohorts.some((c) => c.id === query.cohort) ? query.cohort : undefined;
  const effectiveCohortId = chosenCohort ?? defaultCohortId ?? options.cohorts[0]?.id;
  const listCohort = tab === "applications" ? query.cohort : effectiveCohortId;

  const data = await loadTab(tab, query, listCohort);

  return (
    <ApplicationsView
      data={data}
      query={query}
      counts={counts}
      cohorts={options.cohorts}
      domains={options.domains}
      defaultCohortId={defaultCohortId}
      effectiveCohortId={effectiveCohortId}
      canEdit={canEdit(session.role, "applications")}
      now={currentTime()}
    />
  );
}
