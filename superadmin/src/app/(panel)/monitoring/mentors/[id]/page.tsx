/**
 * Monitoring → mentor detail (SA-16 / Screen 22a, Superadmin PRD §6.6; prototype `mentor-detail.html`).
 *
 * Server Component, read-only. Header: initials avatar · name · "<title> · N of M startups"
 * (title left out when the mentor has none). Cards (website: wide left column, narrow right; phones: stacked):
 *  - Assigned startups and sessions: "name · state · N sessions · Reason: …" (reason only when closed early)
 *  - Feedback: both rating lists (AmpliNxt-only, PRD §9) + "View all feedback"
 *  - Completions and early closures: counts worked out from the assignments, so they match the list.
 * Unknown id → the route's not-found page ("This mentor was not found.").
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { requireSection } from "@/lib/auth/session";
import { initialsOf } from "@/lib/format";
import { ASSIGNMENT_STATE_LABEL, getMentorMonitoring } from "@/lib/monitoring";
import { adminRoutes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mentor monitoring" };

/** Above this many ratings, one line shows the average instead of every rating. */
const LIST_RATINGS_UP_TO = 5;

/** "1 session" / "4 sessions" */
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "Label: 4 of 5 and 5 of 5", "Label: average 4.3 of 5 from 12 ratings", or "Label: No ratings yet". */
function ratingsLine(label: string, ratings: number[]): string {
  if (ratings.length === 0) return `${label}: No ratings yet`;
  if (ratings.length <= LIST_RATINGS_UP_TO) return `${label}: ${ratings.map((r) => `${r} of 5`).join(" and ")}`;
  const average = ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
  return `${label}: average ${average.toFixed(1)} of 5 from ${ratings.length} ratings`;
}

export default async function MentorMonitoringPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSection("monitoring");
  const { id } = await params;
  const mentor = await getMentorMonitoring(id);
  if (!mentor) notFound();

  // Counts come from the same assignment list, so they always match the Monitoring list.
  const count = (state: keyof typeof ASSIGNMENT_STATE_LABEL) => mentor.assignments.filter((a) => a.state === state).length;
  const active = count("active");

  return (
    <div className="max-w-5xl">
      <Link href={adminRoutes.monitoring()} className="hidden lg:inline-flex items-center gap-1 text-label-md text-link hover:underline mb-4">
        <Icon name="arrow_back" size={18} />
        Back to monitoring
      </Link>

      <div className="flex items-center gap-4">
        <div
          role="img"
          aria-label={mentor.fullName}
          className="w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-primary-container text-on-primary text-label-md flex items-center justify-center shrink-0"
        >
          {initialsOf(mentor.fullName)}
        </div>
        <div className="min-w-0">
          <h1 className="text-headline-sm lg:text-headline-md text-text-heading">{mentor.fullName}</h1>
          <p className="text-body-sm lg:text-body-md text-on-surface-variant mt-0.5 tabular-nums">
            {mentor.title ? `${mentor.title} · ` : ""}
            {active} of {mentor.capacity} startups
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 items-start mt-5">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <DetailCard id="h-assigned" title="Assigned startups and sessions">
            {mentor.assignments.length === 0 ? (
              <p className="text-body-sm lg:text-body-md text-on-surface-variant">No startups assigned yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border-subtle">
                {mentor.assignments.map((a) => (
                  <li key={a.id} className="py-2.5 first:pt-0 last:pb-0 text-body-sm lg:text-body-md text-on-surface tabular-nums">
                    {a.startupName} · {ASSIGNMENT_STATE_LABEL[a.state]} · {plural(a.sessions, "session")}
                    {a.state === "closed_early" && a.closeReason ? ` · Reason: ${a.closeReason}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </DetailCard>

          <DetailCard id="h-feedback" title="Feedback">
            <p className="text-body-sm lg:text-body-md text-on-surface tabular-nums">{ratingsLine("Mentor\u2019s ratings of startups", mentor.mentorRatings)}</p>
            <p className="text-body-sm lg:text-body-md text-on-surface tabular-nums">{ratingsLine("Startups\u2019 ratings of sessions", mentor.startupRatings)}</p>
            <p className="text-body-sm text-on-surface-variant">Only AmpliNxt sees these ratings.</p>
            <div>
              <Link href={adminRoutes.monitoring("session-feedback")} className="text-label-md text-link hover:underline">
                View all feedback
              </Link>
            </div>
          </DetailCard>
        </div>

        <div className="lg:col-span-1">
          <DetailCard id="h-closures" title="Completions and early closures">
            <p className="text-body-sm lg:text-body-md text-on-surface tabular-nums">Completed: {count("completed")}</p>
            <p className="text-body-sm lg:text-body-md text-on-surface tabular-nums">Closed early: {count("closed_early")}</p>
          </DetailCard>
        </div>
      </div>
    </div>
  );
}

/** A white card with a heading tied to the region for screen readers. */
function DetailCard({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="animate-up bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-2">
      <h2 id={id} className="text-title text-text-heading mb-1">
        {title}
      </h2>
      {children}
    </section>
  );
}
