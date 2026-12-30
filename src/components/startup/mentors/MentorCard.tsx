import Link from "next/link";
import { FlyingAvatar } from "@/components/motion/FlyingAvatar";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import type { Mentor, MentorRequest } from "@/lib/startup/mentorTypes";
import { ModelBadge, initials } from "./parts";

/**
 * One mentor in the directory (Startup PRD S-13): name, title, years, top three expertise
 * areas, engagement model, monthly hours and two actions.
 *
 * Actions: "View profile" and "Request session". A startup never asks for a mentor to be
 * assigned; it only requests sessions (PRD §3.1). A "Connected" pill shows when AmpliNxt
 * already accepted a first session with this mentor.
 */
export function MentorCard({ mentor, connection }: { mentor: Mentor; connection: MentorRequest | undefined }) {
  return (
    <article className="group relative flex flex-col bg-surface-card rounded-xl border border-border-subtle shadow-sm hover:shadow-md transition-shadow p-5 overflow-hidden">
      <span aria-hidden="true" className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="flex items-start gap-3.5">
        <FlyingAvatar id={`mentor-${mentor.id}`} className="w-14 h-14 rounded-xl bg-surface-container text-primary-container text-headline-sm flex items-center justify-center shrink-0">{initials(mentor.name)}</FlyingAvatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-title text-text-heading">{mentor.name}</h3>
            {connection?.status === "accepted" && <span className="px-2 py-0.5 rounded-full text-label-sm shrink-0 bg-status-success/10 text-status-success">Connected</span>}
          </div>
          <p className="text-body-sm text-text-caption mt-0.5">{mentor.title}</p>
          <p className="flex items-center gap-1 text-body-sm text-text-caption mt-1">
            <Icon name="work_history" size={15} />
            {mentor.years} years experience
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mt-4">
        {mentor.expertise.slice(0, 3).map((item) => (
          <span key={item} className="px-2 py-0.5 rounded bg-surface-container-low text-primary-container text-label-sm">
            {item}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
        <ModelBadge model={mentor.model} />
        {/* Hours are no longer asked from new mentors: shown only when saved earlier */}
        {mentor.hours > 0 && (
          <span className="flex items-center gap-1 text-body-sm text-text-caption">
            <Icon name="schedule" size={16} className="text-secondary" />
            Available {mentor.hours} hrs/month
          </span>
        )}
      </div>

      <div className="flex-1 min-h-5" /> {/* spacer: keeps the buttons at the bottom so they line up across cards */}
      <div className="grid grid-cols-2 gap-2">
        <Link
          href={startupRoutes.mentor(mentor.id)}
          aria-label={`View profile of ${mentor.name}`}
          className="h-10 rounded-lg border border-primary-container text-primary-container hover:bg-surface-container-low text-label-md flex items-center justify-center gap-1.5"
        >
          View profile
        </Link>
        <Link
          href={`${startupRoutes.sessions}?request=${encodeURIComponent(mentor.id)}`}
          aria-label={`Request a session with ${mentor.name}`}
          className="h-10 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-1.5 shadow-sm"
        >
          <Icon name="calendar_month" size={16} />
          Request session
        </Link>
      </div>
    </article>
  );
}
