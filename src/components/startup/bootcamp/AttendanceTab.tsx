"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/datetime";
import { getSessionSlidesUrl, type PastSession, type UpcomingSession } from "@/lib/startup/bootcamp";
import { safeStorageUrl } from "@/lib/safeUrl";
import { downloadSessionIcs } from "./calendarInvite";
import { initials, timeRange } from "./format";

type AttendanceStatus = "attended" | "missed" | "upcoming";
interface Row {
  session: PastSession | UpcomingSession;
  status: AttendanceStatus;
}

/** Look of the status pill. */
const PILLS: Record<AttendanceStatus, { text: string; className: string; icon: string; filled?: boolean }> = {
  attended: { text: "Attended", className: "bg-status-success/10 text-status-success", icon: "check_circle", filled: true },
  missed: { text: "Missed", className: "bg-error-container text-status-error", icon: "cancel" },
  upcoming: { text: "Upcoming", className: "bg-surface-container-high text-primary-container", icon: "event" },
};

function Pill({ status }: { status: AttendanceStatus }) {
  const pill = PILLS[status];
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-label-sm whitespace-nowrap shrink-0 ${pill.className}`}>
      <Icon name={pill.icon} size={14} filled={pill.filled} />
      {pill.text}
    </span>
  );
}

/** Small buttons at the end of a row: Attended -> Slides, Upcoming -> Add to calendar, Missed -> nothing. */
function Resources({ row }: { row: Row }) {
  const { showToast } = useToast();
  /** Asks the server for a short-lived slides link and opens it (only safe links are opened). */
  async function openSlides() {
    try {
      const url = safeStorageUrl(await getSessionSlidesUrl(row.session.id));
      if (!url) throw new Error("No safe slides link");
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      showToast("We could not open the slides. Please try again.", "error");
    }
  }
  const small = "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-label-md transition-colors";
  return (
    <div className="flex flex-wrap items-center gap-2 md:justify-end">
      {row.status === "attended" && "hasSlides" in row.session && row.session.hasSlides && (
        <button
          type="button"
          onClick={() => void openSlides()}
          className={`${small} bg-surface-container-low text-primary-container hover:bg-surface-container`}
        >
          <Icon name="picture_as_pdf" size={16} />
          Slides
        </button>
      )}
      {row.status === "upcoming" && (
        <button type="button" onClick={() => downloadSessionIcs(row.session)} className={`${small} bg-primary-container text-on-primary hover:bg-primary-hover`}>
          <Icon name="calendar_add_on" size={16} />
          Add to calendar
        </button>
      )}
      {row.status === "missed" && <span className="text-body-sm text-text-caption">No resources</span>}
    </div>
  );
}

/**
 * "My attendance" tab (Startup PRD S-12, screen 22): three stat cards, a search box, and the list of
 * sessions the startup registered for: past ones (Attended / Missed) and upcoming registered ones.
 * Newest first. A table on tablets and up, stacked cards on phones.
 *
 * The stat cards always count every row, not just the search result.
 */
export function AttendanceTab({ past, upcoming }: { past: PastSession[]; upcoming: UpcomingSession[] }) {
  const [search, setSearch] = useState("");

  const rows: Row[] = [
    ...past.map((session): Row => ({ session, status: session.attended ? "attended" : "missed" })),
    ...upcoming.filter((session) => session.status === "registered").map((session): Row => ({ session, status: "upcoming" })),
  ].sort((a, b) => b.session.at - a.session.at);

  const attended = rows.filter((row) => row.status === "attended").length;
  const missed = rows.filter((row) => row.status === "missed").length;

  // Plain text match on title or speaker. The search text is never treated as HTML.
  const query = search.trim().toLowerCase();
  const shown = rows.filter((row) => !query || row.session.title.toLowerCase().includes(query) || row.session.speaker.toLowerCase().includes(query));

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {/* Stat cards: Registered · Attended (of past) · Missed */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-5">
        <StatCard label="Registered" icon="event_available" iconClass="bg-surface-container-high text-primary-container" bar="bg-surface-container-high" note="Sessions you signed up for">
          <p className="text-headline-md sm:text-headline-lg text-text-heading mt-1">{rows.length}</p>
        </StatCard>
        <StatCard label="Attended" icon="check_circle" iconClass="bg-status-success/10 text-status-success" iconFilled bar="bg-status-success/30" note="Past sessions you joined">
          <p className="mt-1">
            <span className="text-headline-md sm:text-headline-lg text-status-success">{attended}</span> <span className="text-body-sm text-text-caption">/ {attended + missed} past</span>
          </p>
        </StatCard>
        <StatCard label="Missed" icon="cancel" iconClass="bg-error-container text-status-error" bar="bg-status-error/30" note="Registered but not joined">
          <p className="text-headline-md sm:text-headline-lg text-status-error mt-1">{missed}</p>
        </StatCard>
      </div>

      {/* Session list card: heading + search, then table (tablet and up) or cards (phone) */}
      <div className="bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-title text-text-heading">
            Sessions <span className="ml-1 px-2 py-0.5 rounded-full bg-surface-container text-primary-container text-label-sm">{rows.length}</span>
          </h2>
          <div className="relative w-full sm:w-64">
            <Icon name="search" size={18} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-caption" />
            <label htmlFor="att-search" className="sr-only">
              Search sessions by title or speaker
            </label>
            <input
              id="att-search"
              type="search"
              maxLength={60}
              autoComplete="off"
              placeholder="Search title or speaker"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low text-body-md placeholder:text-text-caption outline-hidden focus:ring-2 focus:ring-primary-container/30"
            />
          </div>
        </div>

        {/* Tablet and up: table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-surface-container-low text-label-sm uppercase tracking-wider text-text-caption">
              <tr>
                <th scope="col" className="px-5 py-3">Session</th>
                <th scope="col" className="px-4 py-3">Date &amp; time</th>
                <th scope="col" className="px-4 py-3">Speaker</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-5 py-3 text-right">Resources</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {shown.map((row) => (
                <tr key={row.session.id} className={`hover:bg-surface-container-low/50 ${row.status === "missed" ? "bg-error-container/10" : ""}`}>
                  <td className="px-5 py-4 text-title text-text-heading">{row.session.title}</td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <span className="block text-label-md text-text-heading">{formatDate(row.session.at)}</span>
                    <span className="block text-body-sm text-text-caption">{timeRange(row.session)}</span>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-full bg-surface-container text-primary-container text-label-md flex items-center justify-center shrink-0">{initials(row.session.speaker)}</span>
                      <span className="min-w-0">
                        <span className="block text-label-md text-text-heading whitespace-nowrap">{row.session.speaker}</span>
                        <span className="block text-body-sm text-text-caption whitespace-nowrap">{row.session.role}</span>
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <Pill status={row.status} />
                  </td>
                  <td className="px-5 py-4">
                    <Resources row={row} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Phone: stacked cards */}
        <ul className="md:hidden flex flex-col gap-3 px-4 pb-4">
          {shown.map((row) => (
            <li key={row.session.id} className="relative bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2.5 overflow-hidden">
              {row.status !== "attended" && (
                <span aria-hidden="true" className={`absolute top-0 inset-x-0 h-[3px] ${row.status === "missed" ? "bg-status-error" : "bg-linear-to-r from-gradient-start to-gradient-end"}`} />
              )}
              <div className="flex items-start justify-between gap-2">
                <p className="text-title text-text-heading">{row.session.title}</p>
                <Pill status={row.status} />
              </div>
              <p className="flex items-center gap-1.5 text-body-sm text-text-caption">
                <Icon name="event" size={16} className="text-primary-container" />
                {formatDate(row.session.at)} · {timeRange(row.session)}
              </p>
              <p className="flex items-center gap-2 text-body-sm text-on-surface-variant">
                <span className="w-7 h-7 rounded-full bg-surface-container text-primary-container text-label-sm flex items-center justify-center shrink-0">{initials(row.session.speaker)}</span>
                <span>
                  <span className="font-semibold text-text-heading">{row.session.speaker}</span>
                  {` · ${row.session.role}`}
                </span>
              </p>
              <Resources row={row} />
            </li>
          ))}
        </ul>
        {shown.length === 0 && <p className="px-5 py-8 text-center text-body-md text-text-caption">No sessions match your search.</p>}
      </div>
    </div>
  );
}

/** One stat card: label, number (children), small note, coloured bar at the bottom. */
function StatCard({
  label,
  icon,
  iconClass,
  iconFilled = false,
  bar,
  note,
  children,
}: {
  label: string;
  icon: string;
  iconClass: string;
  iconFilled?: boolean;
  bar: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative bg-surface-card rounded-xl border border-border-subtle shadow-sm p-3 sm:p-5 overflow-hidden">
      <div className="flex items-start justify-between gap-2">
        <p className="text-body-sm sm:text-label-sm sm:uppercase sm:tracking-wider text-text-caption">{label}</p>
        <span className={`hidden sm:flex w-10 h-10 rounded-lg items-center justify-center ${iconClass}`}>
          <Icon name={icon} size={22} filled={iconFilled} />
        </span>
      </div>
      {children}
      <p className="text-body-sm text-text-caption mt-1 hidden sm:block">{note}</p>
      <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 h-1 ${bar}`} />
    </div>
  );
}
