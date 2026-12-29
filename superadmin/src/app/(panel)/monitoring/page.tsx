/**
 * Monitoring (SA-16 + Session feedback SA-06 / Screen 22, Superadmin PRD §6.6; prototype `monitoring.html`).
 *
 * Server Component: checks the role, reads the tab, search, filters and page from the address
 * (cleaned first, they are untrusted), loads ONLY the open tab's data from the API seam, and renders:
 * title · tab bar (Startups greyed · Mentors · Session feedback) · the open tab's panel.
 * Ratings are AmpliNxt-only (PRD §9): Monitoring is a Super Admin section (PRD §4.2).
 */
import type { Metadata } from "next";
import { FeedbackPanel } from "@/components/monitoring/FeedbackPanel";
import { MentorsPanel } from "@/components/monitoring/MentorsPanel";
import { MONITORING_PANEL_ID, MonitoringTabs } from "@/components/monitoring/MonitoringTabs";
import { parseMonitoringQuery } from "@/components/monitoring/query";
import { requireSection } from "@/lib/auth/session";
import { MONITORING_PAGE_SIZE, listMonitoringMentors, listSessionFeedback } from "@/lib/monitoring";

export const metadata: Metadata = { title: "Monitoring" };

export default async function MonitoringPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireSection("monitoring");
  const query = parseMonitoringQuery(await searchParams);

  return (
    <div className="max-w-5xl">
      <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Monitoring</h1>
      <p className="text-body-sm lg:text-body-md text-on-surface-variant mt-1">See how mentoring is going for each startup and mentor.</p>

      <MonitoringTabs tab={query.tab} />

      <div id={MONITORING_PANEL_ID} role="tabpanel" className="animate-up">
        {query.tab === "session-feedback" ? (
          <FeedbackTab mentor={query.mentor} startup={query.startup} rating={query.rating} page={query.page} />
        ) : (
          <MentorsTab q={query.q ?? ""} page={query.page} />
        )}
      </div>
    </div>
  );
}

/** Loads and shows the Mentors tab. */
async function MentorsTab({ q, page }: { q: string; page: number }) {
  const data = await listMonitoringMentors({ q, page });
  return <MentorsPanel rows={data.rows} total={data.total} page={page} pageSize={MONITORING_PAGE_SIZE} q={q} />;
}

/** Loads and shows the Session feedback tab. */
async function FeedbackTab({ mentor, startup, rating, page }: { mentor?: string; startup?: string; rating?: number; page: number }) {
  const data = await listSessionFeedback({ mentorId: mentor, startupId: startup, rating, page });
  return (
    <FeedbackPanel
      rows={data.rows}
      total={data.total}
      page={page}
      pageSize={MONITORING_PAGE_SIZE}
      mentors={data.mentors}
      startups={data.startups}
      filters={{ mentor: mentor ?? "", startup: startup ?? "", rating: rating ? String(rating) : "" }}
    />
  );
}
