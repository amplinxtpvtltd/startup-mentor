"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { IST_OFFSET, formatDayShort, formatTime } from "@/lib/datetime";
import type { UpcomingSession } from "@/lib/startup/bootcamp";

/** The IST calendar date of a moment, as { year, month (0-11), day }. */
function istDate(ms: number) {
  const shifted = new Date(ms + IST_OFFSET); // the UTC getters then read IST wall-clock values
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth(), day: shifted.getUTCDate() };
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Month grid of the upcoming sessions (Monday first), with previous / next month buttons.
 * Each session is a small button; pressing it switches back to the list and jumps to that
 * session's card (`onSelect`). Today's cell has a blue ring.
 *
 * `now` only decides which month opens first and which cell is "today".
 */
export function CalendarView({ sessions, now, onSelect }: { sessions: UpcomingSession[]; now: number; onSelect: (id: string) => void }) {
  const today = istDate(now);
  const [shown, setShown] = useState({ year: today.year, month: today.month });

  /** Moves the grid by whole months (the Date handles the year change). */
  function move(by: number) {
    const next = new Date(Date.UTC(shown.year, shown.month + by, 1));
    setShown({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  }

  const firstOfMonth = new Date(Date.UTC(shown.year, shown.month, 1));
  const lead = (firstOfMonth.getUTCDay() + 6) % 7; // empty cells before day 1 (Monday = 0)
  const daysInMonth = new Date(Date.UTC(shown.year, shown.month + 1, 0)).getUTCDate();
  const title = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(firstOfMonth);

  return (
    <div className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-title sm:text-headline-sm text-text-heading">{title}</h2>
        <div className="flex gap-1">
          <button type="button" onClick={() => move(-1)} aria-label="Previous month" className="w-9 h-9 rounded-lg hover:bg-surface-container-low flex items-center justify-center">
            <Icon name="chevron_left" size={24} />
          </button>
          <button type="button" onClick={() => move(1)} aria-label="Next month" className="w-9 h-9 rounded-lg hover:bg-surface-container-low flex items-center justify-center">
            <Icon name="chevron_right" size={24} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-label-sm uppercase tracking-wider text-text-caption mb-1" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, index) => (
          <div key={`empty-${index}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1;
          const isToday = today.year === shown.year && today.month === shown.month && today.day === day;
          const todays = sessions.filter((s) => {
            const d = istDate(s.at);
            return d.year === shown.year && d.month === shown.month && d.day === day;
          });
          return (
            <div
              key={day}
              className={`min-h-[64px] sm:min-h-[92px] rounded-lg p-1 sm:p-1.5 flex flex-col gap-1 ${isToday ? "bg-surface-container-low ring-1 ring-primary-container" : "bg-surface"}`}
            >
              <span className={`text-body-sm ${isToday ? "text-primary-container font-semibold" : "text-text-caption"}`}>{day}</span>
              {todays.map((session) => (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => onSelect(session.id)}
                  aria-label={`${session.title}, ${formatDayShort(session.at)} ${formatTime(session.at)}`}
                  className={`w-full text-left rounded px-1 sm:px-1.5 py-0.5 text-[10px] sm:text-body-sm leading-tight truncate ${
                    session.status === "registered"
                      ? "bg-status-success/15 text-status-success"
                      : session.status === "open"
                        ? "bg-surface-container-high text-primary-container"
                        : "bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {formatTime(session.at).replace(":00", "")} {session.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <p className="text-body-sm text-text-caption mt-3">Select a session to see its card.</p>
    </div>
  );
}
