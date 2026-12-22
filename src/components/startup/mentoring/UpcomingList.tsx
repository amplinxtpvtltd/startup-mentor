import { Icon } from "@/components/ui/Icon";
import { downloadCalendarEvent } from "@/lib/calendar";
import { formatDayDate, formatTime } from "@/lib/datetime";
import { isSessionJoinOpen, type MentorSummary, type UpcomingMentoringSession } from "@/lib/startup/mentoring";
import { MentorHead } from "./MentorHead";

const Chip = ({ icon, children }: { icon: string; children: string }) => (
  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant text-label-sm">
    <Icon name={icon} size={15} />
    {children}
  </span>
);

/**
 * "Upcoming" tab: sessions AmpliNxt scheduled. Each card shows the mentor, topic, date, time and
 * "Join" (a real link only from 15 minutes before the start until the end) and "Add to calendar".
 */
export function UpcomingList({ sessions, mentors, now }: { sessions: UpcomingMentoringSession[]; mentors: MentorSummary[]; now: number }) {
  return (
    <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {sessions.map((session) => {
        const mentor = mentors.find((m) => m.id === session.mentorId);
        const open = isSessionJoinOpen(session, now);
        const end = session.at + session.minutes * 60_000;
        return (
          <li key={session.id} className="relative bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-4 overflow-hidden">
            <span aria-hidden="true" className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" />
            <div className="flex items-start justify-between gap-2">
              <MentorHead mentor={mentor} />
              <span className="px-2.5 py-0.5 rounded-full bg-status-success/10 text-status-success text-label-sm shrink-0">Scheduled by AmpliNxt</span>
            </div>
            <p className="text-title text-text-heading">{session.topic}</p>
            <div className="flex flex-wrap gap-2">
              <Chip icon="calendar_today">{formatDayDate(session.at)}</Chip>
              <Chip icon="schedule">{`${formatTime(session.at)} – ${formatTime(end)} IST`}</Chip>
              <Chip icon="videocam">Online</Chip>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-border-subtle">
              {open ? (
                <a href={session.joinUrl} target="_blank" rel="noopener noreferrer" className="h-10 px-5 rounded-lg bg-status-success text-white text-label-md flex items-center justify-center gap-1.5">
                  <Icon name="videocam" size={18} />
                  Join
                </a>
              ) : (
                <button type="button" disabled title="Join opens 15 minutes before the start" className="h-10 px-5 rounded-lg bg-surface-container text-outline text-label-md flex items-center justify-center gap-1.5 cursor-not-allowed">
                  <Icon name="videocam" size={18} />
                  Join
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  downloadCalendarEvent({
                    id: `mentoring-${session.id}`,
                    title: `Mentoring: ${session.topic}${mentor ? ` with ${mentor.name}` : ""}`,
                    description: "Online. Join from Mentoring sessions in the AECO Collective portal.",
                    start: session.at,
                    end,
                    fileName: `aeco-mentoring-${session.id}`,
                  })
                }
                className="h-10 px-4 rounded-lg text-label-md text-primary-container hover:bg-surface-container-low flex items-center justify-center gap-1.5"
              >
                <Icon name="calendar_add_on" size={18} />
                Add to calendar
              </button>
              {!open && <span className="text-body-sm text-text-caption sm:ml-auto">Join opens 15 min before</span>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
