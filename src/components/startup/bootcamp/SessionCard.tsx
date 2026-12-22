import { Icon } from "@/components/ui/Icon";
import { formatDayShort, formatDayOfMonth, formatMonthShort } from "@/lib/datetime";
import { isJoinOpen, type SessionStatus, type UpcomingSession } from "@/lib/startup/bootcamp";
import styles from "./bootcamp.module.css";
import { initials, timeRange } from "./format";

/** Badge per status (Open has none). */
const BADGES: Record<SessionStatus, { text: string; className: string; icon: string | null } | null> = {
  open: null,
  registered: { text: "Registered", className: "bg-status-success/10 text-status-success", icon: "check_circle" },
  full: { text: "Full", className: "bg-surface-container text-on-surface-variant", icon: null },
  waitlist: { text: "On waitlist", className: "bg-warning-container text-status-warning", icon: "hourglass_top" },
};

/**
 * One upcoming boot camp session (Startup PRD S-12).
 *
 * States and what the action area shows:
 *  open        "Register" button, and how many seats are left
 *  registered  green badge + "Join" (the link opens only from 15 minutes before the start until the end)
 *  full        grey badge + "Join waitlist"
 *  waitlist    "On waitlist" badge and a note that AmpliNxt emails if a seat opens
 *
 * `flash` briefly highlights the card (used when the calendar jumps to it).
 * `now` decides whether Join is open; the page refreshes it every 30 seconds.
 */
export function SessionCard({
  session,
  now,
  flash,
  onRegister,
  onWaitlist,
}: {
  session: UpcomingSession;
  now: number;
  flash: boolean;
  onRegister: () => void;
  onWaitlist: () => void;
}) {
  const badge = BADGES[session.status];
  const muted = session.status === "full" || session.status === "waitlist";
  const joinOpen = isJoinOpen(session, now);

  return (
    <article
      id={`session-${session.id}`}
      className={`relative flex flex-col bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-5 overflow-hidden ${flash ? styles.flash : ""}`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0 inset-x-0 h-1 ${
          session.status === "registered" ? "bg-status-success" : session.status === "open" ? "bg-linear-to-r from-gradient-start to-gradient-end" : "bg-outline-variant"
        }`}
      />

      <div className="flex items-start gap-3 sm:gap-4">
        {/* Date block (e.g. 24 NOV) */}
        <div
          aria-hidden="true"
          className={`w-14 h-16 sm:w-16 sm:h-[72px] rounded-lg flex flex-col items-center justify-center shrink-0 bg-surface-container-low ${muted ? "text-on-surface-variant" : "text-primary-container"}`}
        >
          <span className="text-headline-md leading-none">{formatDayOfMonth(session.at).padStart(2, "0")}</span>
          <span className={`mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${muted ? "bg-outline-variant text-on-surface" : "bg-primary-container text-on-primary"}`}>
            {formatMonthShort(session.at)}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-title sm:text-headline-sm text-text-heading">{session.title}</h2>
            {badge && (
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-label-sm shrink-0 ${badge.className}`}>
                {badge.icon && <Icon name={badge.icon} size={14} />}
                {badge.text}
              </span>
            )}
          </div>
          {/* Speaker (initials avatar, no stock photos) */}
          <div className="flex items-center gap-2.5 mt-2">
            <span className="w-9 h-9 rounded-full bg-surface-container text-primary-container text-label-md flex items-center justify-center shrink-0">{initials(session.speaker)}</span>
            <span className="min-w-0">
              <span className="block text-label-md text-text-heading truncate">{session.speaker}</span>
              <span className="block text-body-sm text-text-caption truncate">{session.role}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Time · Online chip · seats */}
      <div className="flex flex-wrap items-center gap-2 mt-4">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant text-label-sm">
          <Icon name="schedule" size={15} />
          {formatDayShort(session.at)} · {timeRange(session)}
        </span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant text-label-sm">
          <Icon name="videocam" size={15} />
          Online
        </span>
        {session.status === "open" && (
          <span className={`text-label-sm ${session.seatsLeft <= 10 ? "text-status-warning" : "text-status-success"}`}>{session.seatsLeft} seats left</span>
        )}
        {session.status === "full" && <span className="text-label-sm text-text-caption">No seats left</span>}
      </div>

      {/* Action */}
      <div className="mt-4 pt-4 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2">
        {session.status === "open" && (
          <button
            type="button"
            onClick={onRegister}
            className="w-full sm:w-auto h-11 px-6 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-sm"
          >
            <Icon name="event_available" size={18} />
            Register
          </button>
        )}
        {session.status === "registered" && (
          <>
            {!joinOpen && <span className="text-body-sm text-text-caption sm:mr-auto text-center sm:text-left">Join opens 15 minutes before the start</span>}
            {joinOpen ? (
              <a
                href={session.joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto h-11 px-6 rounded-lg bg-status-success hover:opacity-90 text-white text-label-md flex items-center justify-center gap-2 shadow-sm"
              >
                <Icon name="videocam" size={18} />
                Join
              </a>
            ) : (
              <button type="button" disabled className="w-full sm:w-auto h-11 px-6 rounded-lg bg-surface-container text-outline text-label-md flex items-center justify-center gap-2 cursor-not-allowed">
                <Icon name="videocam" size={18} />
                Join
              </button>
            )}
          </>
        )}
        {session.status === "full" && (
          <button
            type="button"
            onClick={onWaitlist}
            className="w-full sm:w-auto h-11 px-5 rounded-lg border border-primary-container text-primary-container hover:bg-surface-container-low text-label-md flex items-center justify-center gap-2"
          >
            <Icon name="hourglass_top" size={18} />
            Join waitlist
          </button>
        )}
        {session.status === "waitlist" && <span className="text-body-sm text-text-caption text-center sm:text-right">You will get an email if a seat opens.</span>}
      </div>
    </article>
  );
}
