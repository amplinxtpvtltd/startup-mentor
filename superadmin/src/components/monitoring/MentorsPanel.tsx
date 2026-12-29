"use client";

/**
 * Monitoring → Mentors tab (Screen 22; prototype `monitoring.html` #panel-mentors).
 *
 * Search by mentor name (shared `SearchBox`: the server searches once typing pauses, via `?q=`),
 * then a table on website (Mentor · Capacity · Startups · Sessions · Action "View") and one card per
 * mentor on phones. "View" opens the mentor's monitoring detail. Paged on the server.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pager } from "@/components/ui/Pager";
import { SearchBox } from "@/components/ui/SearchBox";
import type { MonitoringMentorRow } from "@/lib/monitoring";
import { adminRoutes } from "@/lib/routes";
import { SEARCH_MAX, monitoringHref } from "./query";

const OUTLINE_LINK =
  "inline-flex items-center justify-center rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md whitespace-nowrap";

/** "4 sessions" / "1 session" */
const sessionsText = (n: number) => `${n} ${n === 1 ? "session" : "sessions"}`;

export function MentorsPanel({
  rows,
  total,
  page,
  pageSize,
  q,
}: {
  rows: MonitoringMentorRow[];
  total: number;
  page: number;
  pageSize: number;
  /** Search text from the address. */
  q: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  /** Asks the server for matches (page goes back to 1; an empty search shows every mentor). */
  function onSearch(text: string) {
    startTransition(() => router.replace(monitoringHref({ tab: "mentors", q: text || undefined })));
  }

  return (
    <div>
      {/* Search by mentor name (website and phones). */}
      <SearchBox className="mt-4 w-full lg:max-w-sm" value={q} onSearch={onSearch} label="Search mentor" placeholder="Search mentor" maxLength={SEARCH_MAX} />

      <div aria-busy={pending} className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {rows.length === 0 ? (
          <div className="mt-5 bg-surface-card rounded-xl border border-border-subtle">
            {q ? (
              <EmptyState icon="person_search" title="No mentors found." description="Try a different name." />
            ) : (
              <EmptyState icon="groups" title="No mentors to monitor yet." description="Active mentors appear here once they are approved." />
            )}
          </div>
        ) : (
          <>
            {/* Website: table. */}
            <section aria-label="Mentors monitoring list" className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface">
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Mentor</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Capacity</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Startups</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Sessions</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {rows.map((m) => (
                    <tr key={m.id} className="animate-up">
                      <td className="px-4 py-4 text-label-md text-text-heading">{m.fullName}</td>
                      <td className="px-4 py-4 text-body-sm text-on-surface-variant tabular-nums">
                        {m.activeStartups} of {m.capacity} startups
                      </td>
                      <td className="px-4 py-4 text-body-sm text-on-surface-variant tabular-nums">{m.activeStartups} active</td>
                      <td className="px-4 py-4 text-body-sm text-on-surface-variant tabular-nums">{sessionsText(m.sessions)}</td>
                      <td className="px-4 py-4 text-right">
                        <Link href={adminRoutes.mentorMonitoring(m.id)} aria-label={`View ${m.fullName}`} className={`${OUTLINE_LINK} h-10 px-4`}>
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Phones: one card per mentor. */}
            <section aria-label="Mentors monitoring list" className="lg:hidden mt-4 flex flex-col gap-3">
              {rows.map((m) => (
                <article key={m.id} className="animate-up bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2">
                  <h2 className="text-title text-text-heading">{m.fullName}</h2>
                  <p className="text-body-sm text-on-surface-variant tabular-nums">
                    {m.activeStartups} of {m.capacity} startups · {m.activeStartups} active · {sessionsText(m.sessions)}
                  </p>
                  <Link href={adminRoutes.mentorMonitoring(m.id)} aria-label={`View ${m.fullName}`} className={`${OUTLINE_LINK} w-full h-11`}>
                    View
                  </Link>
                </article>
              ))}
            </section>
          </>
        )}

        <Pager
          page={page}
          pageSize={pageSize}
          total={total}
          label="Mentors pages"
          hrefFor={(p) => monitoringHref({ tab: "mentors", q: q || undefined, page: p })}
        />
      </div>
    </div>
  );
}
