"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { MINUTE, formatDayDate, formatTime } from "@/lib/datetime";
import type { SelectionRound } from "@/lib/startup/application";

/**
 * One selection round card (Startup PRD S-10, "Selection rounds" tab).
 *
 * Three looks, from `round.status`:
 *  - "not-scheduled": muted card, no actions.
 *  - "result": the round was attended, shows the published result.
 *  - "scheduled": date, time, format, and the actions
 *      Confirm attendance · Join (opens 15 minutes before the start) · Add to calendar.
 *
 * Props:
 *  - `now`: current time in ms (the parent refreshes it every 30 s so Join switches on without a reload).
 *  - `confirmed` / `onConfirm`: "attendance confirmed" flag, owned by the parent
 *    (the server remembers it, so confirming on either the Dashboard card or this page shows on both).
 */

/** Join opens this long before the start (PRD S-10). The server enforces it too. */
const JOIN_OPENS_BEFORE = 15 * MINUTE;

/** Builds an .ics calendar file for a round and saves it. Nothing leaves the browser. */
function downloadCalendarFile(round: SelectionRound & { start: number; minutes: number }): void {
  const toUtc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AECO Collective//Startup Portal//EN",
    "BEGIN:VEVENT",
    `UID:${round.id}-${round.start}@aeco-collective.example`,
    `DTSTAMP:${toUtc(Date.now())}`,
    `DTSTART:${toUtc(round.start)}`,
    `DTEND:${toUtc(round.start + round.minutes * MINUTE)}`,
    `SUMMARY:AECO Collective - ${round.name}`,
    "DESCRIPTION:Online. Join from Application & Selection in the AECO Collective portal.",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([lines], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `aeco-${round.id}-round.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Small icon + label + value row used for date, time and format. */
function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-8 h-8 rounded-lg bg-surface-card text-primary-container flex items-center justify-center shrink-0">
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0">
        <span className="block text-body-sm text-text-caption">{label}</span>
        <span className="block text-label-md text-text-heading">{value}</span>
      </span>
    </div>
  );
}

export function RoundCard({
  round,
  now,
  confirmed,
  onConfirm,
}: {
  round: SelectionRound;
  now: number;
  confirmed: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  // Not scheduled yet: muted card, no actions.
  if (round.status === "not-scheduled" || round.start === undefined || round.minutes === undefined) {
    return (
      <article className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-4 sm:p-5 flex items-center gap-3">
        <span className="w-10 h-10 rounded-lg bg-surface-card text-outline flex items-center justify-center shrink-0">
          <Icon name="lock" size={20} />
        </span>
        <div className="min-w-0">
          <h2 className="text-title text-on-surface-variant">{round.name}</h2>
          <p className="text-body-sm text-text-caption">Date will be shared after the Primary Round result.</p>
        </div>
      </article>
    );
  }

  const start = round.start;
  const minutes = round.minutes;
  const end = start + minutes * MINUTE;
  const attended = round.status === "result";

  // Status pill. Words always say the status; colour only supports them.
  const status = attended
    ? { text: "Attended", pill: "bg-status-success/10 text-status-success", bar: "bg-status-success", icon: "check_circle" }
    : confirmed
      ? { text: "Confirmed", pill: "bg-status-success/10 text-status-success", bar: "bg-linear-to-r from-gradient-start to-gradient-end", icon: "event_available" }
      : { text: "Scheduled", pill: "bg-warning-container text-status-warning", bar: "bg-linear-to-r from-gradient-start to-gradient-end", icon: "event_upcoming" };

  // Join works only from 15 minutes before the start until the end, and only for a secure (https) link.
  const joinOpen = now >= start - JOIN_OPENS_BEFORE && now <= end && !!round.joinLink?.startsWith("https://");

  return (
    <article className="relative bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-6 overflow-hidden">
      <span aria-hidden="true" className={`absolute top-0 inset-x-0 h-1 ${status.bar}`} />

      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center shrink-0">
            <Icon name={status.icon} size={20} />
          </span>
          <h2 className="text-title sm:text-headline-sm text-text-heading truncate">{round.name}</h2>
        </div>
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-sm shrink-0 ${status.pill}`}>
          <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current" />
          {status.text}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 sm:p-4 rounded-lg bg-surface-container-low">
        <InfoRow icon="calendar_today" label={attended ? "Held on" : "Date"} value={formatDayDate(start)} />
        <InfoRow icon="schedule" label="Time" value={`${formatTime(start)} – ${formatTime(end)} IST`} />
        <InfoRow icon="videocam" label="Format" value="Online · AmpliNxt selection panel" />
      </div>

      {attended ? (
        // Attended: show the published result.
        <div className="mt-4 p-3 rounded-lg bg-status-success/10 flex items-start gap-2.5">
          <Icon name="task_alt" size={20} filled className="text-status-success shrink-0" />
          <div className="min-w-0">
            <p className="text-label-md text-status-success">Result published</p>
            <p className="text-body-sm text-on-surface-variant mt-0.5">{round.result}</p>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          {/* Confirm attendance: turns green and stays disabled once confirmed. */}
          <Button
            icon={confirmed ? "check_circle" : "how_to_reg"}
            onClick={onConfirm}
            disabled={confirmed}
            className={confirmed ? "bg-status-success! hover:bg-status-success! opacity-100! cursor-default" : ""}
          >
            {confirmed ? "Attendance confirmed" : "Confirm attendance"}
          </Button>

          {/* Join: a real link only inside the window; otherwise a disabled button with the reason next to it. */}
          <div className="flex flex-col">
            {joinOpen ? (
              <a
                href={round.joinLink}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-5 rounded-lg bg-secondary text-white text-label-md flex items-center justify-center gap-2 hover:opacity-90"
              >
                <Icon name="videocam" size={18} />
                Join
              </a>
            ) : (
              <>
                <button
                  type="button"
                  disabled
                  aria-describedby={`join-hint-${round.id}`}
                  title="Available 15 minutes before start"
                  className="h-11 px-5 rounded-lg bg-surface-container text-outline text-label-md flex items-center justify-center gap-2 cursor-not-allowed"
                >
                  <Icon name="videocam_off" size={18} />
                  Join
                </button>
                {/* Phones: the hint is shown under the button. Everyone: a hidden copy that screen readers read as the button's description. */}
                <span aria-hidden="true" className="sm:hidden text-body-sm text-text-caption text-center mt-1">
                  Available 15 minutes before start
                </span>
                <span id={`join-hint-${round.id}`} className="sr-only">
                  Available 15 minutes before start
                </span>
              </>
            )}
          </div>

          <Button variant="ghost" icon="calendar_add_on" className="sm:ml-auto px-3! gap-1.5!" onClick={() => downloadCalendarFile({ ...round, start, minutes })}>
            Add to calendar
          </Button>
        </div>
      )}
    </article>
  );
}
