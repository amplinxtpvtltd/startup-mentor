import { Icon } from "@/components/ui/Icon";
import { formatDayShort, formatTime } from "@/lib/datetime";
import { isMeetingJoinOpen, type InvestorMeeting } from "@/lib/startup/investors";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** "Mon, 21 Dec, 11:00 AM" */
const meetingText = (ms: number) => `${formatDayShort(ms)}, ${formatTime(ms)}`;

/** Status pill + Join button. Join is a real link only from 15 minutes before the start until the end. */
function Status({ meeting, now }: { meeting: InvestorMeeting; now: number }) {
  const done = meeting.status === "completed";
  const joinClass = "h-9 px-4 rounded-lg text-label-md flex items-center gap-1.5";
  return (
    <div className="flex flex-col items-start md:items-end gap-2">
      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label-sm ${done ? "bg-surface-container text-on-surface-variant" : "bg-status-success/10 text-status-success"}`}>
        <Icon name={done ? "task_alt" : "event_available"} size={14} />
        {done ? "Completed" : "Scheduled by AmpliNxt"}
      </span>
      {!done &&
        (isMeetingJoinOpen(meeting, now) ? (
          <a href={meeting.joinUrl} target="_blank" rel="noopener noreferrer" aria-label={`Join meeting with ${meeting.name}`} className={`${joinClass} bg-status-success text-white`}>
            <Icon name="videocam" size={18} />
            Join
          </a>
        ) : (
          <button type="button" disabled title="Join opens 15 minutes before the start" aria-label={`Join meeting with ${meeting.name}`} className={`${joinClass} bg-surface-container text-outline cursor-not-allowed`}>
            <Icon name="videocam" size={18} />
            Join
          </button>
        ))}
    </div>
  );
}

/**
 * "Investor meetings" card (Startup PRD S-16, §3.1). Read-only: AmpliNxt accepted each
 * investor's intro and set the date, time and link. There is no accept / decline here and
 * the startup's contact details are never shown to investors.
 *
 * Order: upcoming first (soonest first), then completed (newest first).
 * A table on tablets and up, stacked cards on phones.
 */
export function MeetingsCard({ meetings, now }: { meetings: InvestorMeeting[]; now: number }) {
  const sorted = [...meetings].sort((a, b) => {
    const rankA = a.status === "scheduled" ? 0 : 1;
    const rankB = b.status === "scheduled" ? 0 : 1;
    return rankA - rankB || (rankA === 0 ? a.meetingAt - b.meetingAt : b.meetingAt - a.meetingAt);
  });
  const upcoming = meetings.filter((m) => m.status === "scheduled").length;

  return (
    <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6" aria-labelledby="req-h">
      <div className="flex flex-wrap items-center gap-2 mb-1">
        <h2 id="req-h" className="text-headline-sm text-text-heading">
          Investor meetings
        </h2>
        <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary-container text-label-sm">{upcoming} upcoming</span>
      </div>
      <p className="text-body-sm text-text-caption mb-4 flex items-start gap-1.5">
        <Icon name="shield_person" size={16} className="shrink-0" />
        Arranged by AmpliNxt. Your contact details are never shared with investors.
      </p>

      {/* Tablet and up: table */}
      <div className="hidden md:block overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
        <table className="w-full text-left">
          <thead className="bg-surface-container-low text-label-sm uppercase tracking-wider text-text-caption">
            <tr>
              <th scope="col" className="px-4 py-3 rounded-l-lg">Investor</th>
              <th scope="col" className="px-4 py-3">Firm</th>
              <th scope="col" className="px-4 py-3 w-[34%]">Message</th>
              <th scope="col" className="px-4 py-3">Meeting (IST)</th>
              <th scope="col" className="px-4 py-3 text-right rounded-r-lg">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {sorted.map((meeting) => (
              <tr key={meeting.id} className={`align-top ${meeting.status === "completed" ? "opacity-70" : ""}`}>
                <td className="px-4 py-4">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-surface-container text-primary-container text-label-md flex items-center justify-center shrink-0">{initials(meeting.name)}</span>
                    <div className="min-w-0">
                      <p className="text-label-md text-text-heading whitespace-nowrap">{meeting.name}</p>
                      <p className="text-body-sm text-text-caption whitespace-nowrap">{meeting.role}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-4">
                  <p className="text-label-md text-text-heading whitespace-nowrap">{meeting.firm}</p>
                  <p className="text-body-sm text-text-caption mt-0.5">{meeting.focus}</p>
                </td>
                <td className="px-4 py-4">
                  <p className="p-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant italic">“{meeting.message}”</p>
                </td>
                <td className="px-4 py-4 whitespace-nowrap">
                  <p className="text-label-md text-text-heading">{meetingText(meeting.meetingAt)}</p>
                  <p className="text-body-sm text-text-caption">{meeting.minutes} min · Online</p>
                </td>
                <td className="px-4 py-4 text-right">
                  <Status meeting={meeting} now={now} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone: cards */}
      <ul className="md:hidden flex flex-col gap-3">
        {sorted.map((meeting) => (
          <li key={meeting.id} className={`relative rounded-xl border border-border-subtle p-4 flex flex-col gap-3 overflow-hidden ${meeting.status === "completed" ? "opacity-80" : ""}`}>
            {meeting.status !== "completed" && <span aria-hidden="true" className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" />}
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-xl bg-surface-container text-primary-container text-label-md flex items-center justify-center shrink-0">{initials(meeting.name)}</span>
              <div className="min-w-0">
                <p className="text-title text-text-heading truncate">{meeting.name}</p>
                <p className="text-body-sm text-secondary truncate">{meeting.firm}</p>
              </div>
            </div>
            <p className="p-3 rounded-lg bg-surface-container-low text-body-md text-on-surface-variant">“{meeting.message}”</p>
            <p className="flex items-center gap-1.5 text-label-md text-text-heading">
              <Icon name="event" size={18} className="text-primary-container" />
              {meetingText(meeting.meetingAt)} IST · {meeting.minutes} min
            </p>
            <Status meeting={meeting} now={now} />
          </li>
        ))}
      </ul>
      {meetings.length === 0 && (
        <p className="py-8 text-center text-body-md text-text-caption">No investor meetings yet. When AmpliNxt accepts an investor&apos;s intro request, the meeting shows here.</p>
      )}
    </section>
  );
}
