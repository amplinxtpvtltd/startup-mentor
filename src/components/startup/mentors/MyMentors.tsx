import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { formatDayMonth } from "@/lib/datetime";
import { startupRoutes } from "@/lib/portal/routes";
import type { Mentor, MentorRequest } from "@/lib/startup/mentorTypes";
import { initials } from "./parts";

/**
 * "My mentors" tab (Startup PRD S-13, screen 25): the mentors AmpliNxt connected to this startup
 * (a mentor is assigned when AmpliNxt accepts the first session). A summary bar, then one card
 * per mentor with "Connected since", their focus areas and a "Request session" button.
 */
export function MyMentors({ mentors, connections }: { mentors: Mentor[]; connections: Record<string, MentorRequest> }) {
  const connected = mentors.filter((mentor) => connections[mentor.id]?.status === "accepted");
  const count = connected.length;

  if (count === 0) {
    return (
      <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-8 text-center">
        <p className="text-title text-text-heading">No connected mentors yet</p>
        <p className="text-body-md text-text-caption mt-1">Request a session with a mentor. When AmpliNxt accepts it, the mentor appears here.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Summary bar */}
      <div className="relative bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-5 flex items-center gap-3 overflow-hidden">
        <span aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-1.5 bg-linear-to-b from-gradient-start to-gradient-end" />
        <span className="w-10 h-10 rounded-xl bg-surface-container-low text-primary-container flex items-center justify-center shrink-0 ml-1">
          <Icon name="handshake" size={24} />
        </span>
        <p className="text-body-md text-on-surface-variant">
          <strong className="text-text-heading">{count + (count === 1 ? " mentor" : " mentors")} connected</strong>
          {" · Request a session with any of them, or with a new mentor from Find a mentor."}
        </p>
      </div>

      <ul className="flex flex-col gap-3">
        {connected.map((mentor) => {
          const connection = connections[mentor.id];
          if (!connection) return null;
          return (
            <li key={mentor.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4">
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <Link href={startupRoutes.mentor(mentor.id)} aria-label={`View profile of ${mentor.name}`} className="relative shrink-0">
                  <span className="w-14 h-14 rounded-xl bg-surface-container text-primary-container text-headline-sm flex items-center justify-center">{initials(mentor.name)}</span>
                  <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full text-white flex items-center justify-center ring-2 ring-white bg-status-success">
                    <Icon name="check" size={13} />
                  </span>
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Link href={startupRoutes.mentor(mentor.id)} className="text-title text-text-heading hover:text-primary-container">
                      {mentor.name}
                    </Link>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-sm bg-status-success/10 text-status-success">
                      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current" />
                      Connected
                    </span>
                    <span className="text-body-sm text-text-caption">Connected since {formatDayMonth(new Date(connection.sentAt).getTime())}</span>
                  </div>
                  <p className="text-body-md text-on-surface-variant mt-0.5">{mentor.title}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-label-sm uppercase tracking-wider text-text-caption mr-0.5">Focus</span>
                    {connection.focus
                      .split(/,\s*/)
                      .filter(Boolean)
                      .map((focus) => (
                        <span key={focus} className="px-2 py-0.5 rounded bg-surface-container-low text-primary-container text-label-sm">
                          {focus}
                        </span>
                      ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 lg:justify-end pt-3 lg:pt-0 border-t lg:border-t-0 border-border-subtle">
                <Link
                  href={`${startupRoutes.sessions}?request=${encodeURIComponent(mentor.id)}`}
                  className="flex-1 lg:flex-none h-10 px-4 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Icon name="calendar_month" size={18} />
                  Request session
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
