import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import type { EndedAssociation } from "@/lib/mentor/api";
import { MENTOR_SUPPORT_EMAIL } from "@/lib/mentor/config";
import { formatShortGb } from "@/lib/mentor/format";
import { mentorRoutes } from "@/lib/portal/routes";

/**
 * Shown when the mentor's association with AmpliNxt has ended (Mentor PRD M-25). It is grey, not an error:
 * past startups and sessions stay readable, and new startups or sessions are paused until the mentor rejoins.
 * The menu locks "Find startups" while this is the state (see `nav-config.ts`).
 */
export function AssociationEndedScreen({ ended }: { ended: EndedAssociation }) {
  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-6 lg:pt-10 pb-24 md:pb-12">
      <div className="max-w-2xl mx-auto flex flex-col gap-6">
        {/* Main card: grey tone, because the association is no longer active */}
        <section className="relative overflow-hidden bg-surface-card rounded-xl shadow-sm sm:shadow-md px-6 py-8 sm:p-10 flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center mb-5" aria-hidden="true">
            <Icon name="event_busy" size={28} />
          </div>
          <h1 className="text-headline-md text-text-heading mb-2">Your association with AmpliNxt ended on <span>{formatShortGb(ended.endedAt)}</span></h1>
          <p className="text-body-lg text-on-surface-variant max-w-md mb-8">You can still view your past startups and sessions.</p>
          <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <Link href={mentorRoutes.profile} className="h-11 px-6 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center justify-center gap-2 shadow-sm hover:bg-primary-hover">
              <span>View profile</span>
              <Icon name="arrow_forward" size={18} />
            </Link>
            {/* Shown only when the support address is set (NEXT_PUBLIC_MENTOR_SUPPORT_EMAIL) */}
            {MENTOR_SUPPORT_EMAIL && (
            <a href={`mailto:${MENTOR_SUPPORT_EMAIL}?subject=${encodeURIComponent("Rejoin AmpliNxt as a mentor")}`} className="h-11 px-5 rounded-lg text-primary-container text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-surface-container-low">
              <span>Contact AmpliNxt to rejoin</span>
            </a>
            )}
          </div>
        </section>

        {/* Read-only archive: the counts come from the data; each tile opens its list */}
        <section aria-labelledby="archive-h">
          <div className="mb-2 px-1 flex items-center justify-between">
            <h2 id="archive-h" className="text-label-sm uppercase tracking-wider text-text-caption">Your archive</h2>
            <span className="text-body-sm text-text-caption flex items-center gap-1">
              <Icon name="visibility" size={14} />
              Read-only
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <Link href={`${mentorRoutes.requests}?tab=ended`} className="bg-surface-card rounded-xl shadow-sm p-4 flex flex-col gap-1 hover:shadow-md transition-shadow">
              <span className="w-9 h-9 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center" aria-hidden="true">
                <Icon name="rocket_launch" size={20} />
              </span>
              <span className="mt-1 text-headline-md text-text-heading">{ended.pastStartups}</span>
              <span className="text-body-sm text-on-surface-variant">Past startups</span>
            </Link>
            <Link href={`${mentorRoutes.sessions}?tab=past`} className="bg-surface-card rounded-xl shadow-sm p-4 flex flex-col gap-1 hover:shadow-md transition-shadow">
              <span className="w-9 h-9 rounded-lg bg-surface-container-low text-secondary flex items-center justify-center" aria-hidden="true">
                <Icon name="event" size={20} />
              </span>
              <span className="mt-1 text-headline-md text-text-heading">{ended.pastSessions}</span>
              <span className="text-body-sm text-on-surface-variant">Past sessions</span>
            </Link>
          </div>
        </section>

        {/* What changed: a plain explanation of what is locked */}
        <p className="px-4 py-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
          <Icon name="lock" size={18} className="text-secondary shrink-0" />
          <span>AmpliNxt won&apos;t assign new startups or schedule sessions while your association is inactive. &quot;Find startups&quot; is locked.</span>
        </p>
      </div>
    </div>
  );
}
