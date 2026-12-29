"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { AddToCalendar } from "@/components/mentor/AddToCalendar";
import { MentorEmpty } from "@/components/mentor/MentorEmpty";
import { DAY, HOUR, MINUTE } from "@/lib/datetime";
import { formatClock, formatDayGb, relativeDay } from "@/lib/mentor/format";
import { sendSessionRequest, withdrawSessionRequest } from "@/lib/mentor/sessionRequests";
import type { MentorData, MentorSession, MentorStartup, SessionRequest } from "@/lib/mentor/types";
import { JOIN_EARLY, useSessionClock } from "@/lib/mentor/useSessionClock";
import { mentorRoutes } from "@/lib/portal/routes";
import { useMentorSession } from "@/lib/portal/session-context";
import { safeHttpsUrl } from "@/lib/safeUrl";
import { SessionMoreMenu } from "./SessionMenus";
import { SessionRequestSheet, type RequestTarget } from "./SessionRequestSheet";

type TabId = "upcoming" | "past";

/** Upcoming = not ended yet and not cancelled · Past = ended or cancelled. */
const TABS: Array<{ id: TabId; label: string; empty: [string, string, string] }> = [
  { id: "upcoming", label: "Upcoming", empty: ["event_upcoming", "No upcoming sessions", "AmpliNxt schedules your sessions. They appear here."] },
  { id: "past", label: "Past", empty: ["history", "No past sessions", "Sessions you have held appear here, with their notes."] },
];

const endOf = (s: MentorSession) => s.start + s.minutes * MINUTE;

/**
 * Sessions (Mentor PRD M-19 / M-20): Upcoming and Past tabs with a search by startup or topic, a table on
 * tablet and up and cards on phones, a "Next session" card on wide screens, and the pop-up for asking
 * AmpliNxt for a new time or a cancellation. All times are in IST.
 */
export function SessionsScreen({ data, initialTab }: { data: MentorData; initialTab: TabId }) {
  const { showToast } = useToast();
  const readOnly = useMentorSession().access === "ended"; // after the association has ended nothing can be changed
  const now = useSessionClock(data.now, data.sessions); // "Starts in N min", Join and the tabs stay right while the page is open
  const [tab, setTab] = useState<TabId>(initialTab);
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<RequestTarget | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  // Sessions come from the server with their notes state and any request still waiting for AmpliNxt.
  const sessions = data.sessions;
  // Waiting requests by session id. Starts from the server data and changes only after the server confirms
  // a new request or a withdrawal, so the amber badge never shows something that was not saved.
  const [requests, setRequests] = useState<Record<string, SessionRequest>>(() => {
    const start: Record<string, SessionRequest> = {};
    for (const session of data.sessions) if (session.request) start[session.id] = session.request;
    return start;
  });

  const startupOf = (id: string) => data.startups.find((s) => s.id === id);
  const assignmentFor = (startupId: string) => data.assignments.find((a) => a.startupId === startupId);
  const listFor = (id: TabId) =>
    id === "upcoming"
      ? sessions.filter((s) => !s.cancelled && endOf(s) > now).sort((a, b) => a.start - b.start)
      : sessions.filter((s) => s.cancelled || endOf(s) <= now).sort((a, b) => b.start - a.start);

  const all = listFor(tab);
  const q = query.trim().toLowerCase();
  const list = all.filter((s) => !q || (startupOf(s.startupId)?.name.toLowerCase().includes(q) ?? false) || s.topic.toLowerCase().includes(q));
  const rows = list.flatMap((session) => {
    const startup = startupOf(session.startupId);
    return startup ? [{ session, startup }] : [];
  });
  const empty = rows.length === 0;
  const upcoming = listFor("upcoming");
  const next = upcoming[0];
  const nextStartup = next && startupOf(next.startupId);
  const weekCount = upcoming.filter((s) => s.start < now + 7 * DAY).length;
  const notesToAdd = readOnly ? 0 : sessions.filter((s) => !s.cancelled && endOf(s) <= now && s.notes === false).length;
  const notesText = notesToAdd ? `${notesToAdd} ${notesToAdd === 1 ? "session" : "sessions"}` : "All done";
  const tabInfo = TABS.find((t) => t.id === tab) ?? TABS[0]!;
  const searching = q !== "" && all.length > 0;

  /** Opens a tab and keeps it in the address (no reload), so links and Back keep it. */
  function openTab(id: TabId) {
    setTab(id);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", id);
    window.history.replaceState(null, "", `?${params.toString()}`);
  }

  /** Sends a new-time or cancellation request. On failure the pop-up closes and an error toast asks to try again. */
  async function send(request: RequestTarget, reason: string, note: string) {
    try {
      await sendSessionRequest(request.session.id, { type: request.type, reason, note });
    } catch {
      closeSheet();
      showToast("We could not send your request. Please try again.", "error");
      return;
    }
    setRequests((current) => ({ ...current, [request.session.id]: { type: request.type, reason, note, at: Date.now() } }));
    setTarget(null);
    showToast(request.type === "cancel" ? "Cancellation request sent to AmpliNxt." : "Request for a new time sent to AmpliNxt.");
  }

  /** Withdraws the waiting request. The badge goes only after the server confirms. */
  async function withdraw(session: MentorSession) {
    try {
      await withdrawSessionRequest(session.id);
    } catch {
      showToast("We could not withdraw your request. Please try again.", "error");
      return;
    }
    setRequests((current) => {
      const { [session.id]: _removed, ...rest } = current;
      void _removed;
      return rest;
    });
    showToast("Request withdrawn. The session stays as booked.");
  }

  /** Closing the pop-up returns focus to the menu button that opened it. */
  function closeSheet() {
    setTarget(null);
    requestAnimationFrame(() => {
      if (opener.current?.isConnected) opener.current.focus();
    });
  }

  const moreMenu = (session: MentorSession, startup: MentorStartup): ReactNode =>
    // Hidden once the session has started (too late to change it here) and after the association has ended.
    readOnly || now >= session.start ? null : (
      <SessionMoreMenu
        name={startup.name}
        hasRequest={!!requests[session.id]}
        onReschedule={(button) => {
          opener.current = button;
          setTarget({ session, startup, type: "reschedule" });
        }}
        onCancel={(button) => {
          opener.current = button;
          setTarget({ session, startup, type: "cancel" });
        }}
        onWithdraw={() => void withdraw(session)}
      />
    );

  /** Startup avatar, name (a link to its request page) and category · stage. */
  const startupBlock = (session: MentorSession, startup: MentorStartup, big = false) => {
    const assignment = assignmentFor(session.startupId);
    const nameClass = "block text-label-md text-text-heading truncate";
    return (
      <div className="flex items-center gap-3 min-w-0">
        <span className={`${big ? "w-11 h-11" : "w-10 h-10"} rounded-lg bg-surface-container-high text-primary-container text-label-md flex items-center justify-center shrink-0`}>{startup.initials}</span>
        <div className="min-w-0">
          {assignment ? (
            <Link href={mentorRoutes.request(assignment.id)} className={`${nameClass} hover:text-primary-container hover:underline`}>
              {startup.name}
            </Link>
          ) : (
            <span className={nameClass}>{startup.name}</span>
          )}
          <span className="block text-body-sm text-text-caption truncate">{`${startup.category} · ${startup.stage}`}</span>
        </div>
      </div>
    );
  };

  /** Relative-day badge, date, time · duration, and "Starts in N min" when close. */
  const whenBlock = (session: MentorSession, className = "") => {
    const rel = relativeDay(session.start, now);
    const close = !session.cancelled && endOf(session) > now && session.start - now < 2 * HOUR;
    const live = now >= session.start - JOIN_EARLY;
    const minutes = Math.round((session.start - now) / MINUTE);
    return (
      <div className={className}>
        <div className="flex items-center gap-1.5 flex-wrap">
          {rel && <span className={`px-2 py-0.5 rounded-md text-label-sm ${rel === "Today" ? "bg-warning-container text-status-warning" : "bg-surface-container-low text-on-surface-variant"}`}>{rel}</span>}
          <span className="text-label-md text-text-heading whitespace-nowrap">{formatDayGb(session.start)}</span>
        </div>
        <p className="text-body-sm text-on-surface-variant mt-0.5 whitespace-nowrap">{`${formatClock(session.start)} IST · ${session.minutes} min`}</p>
        {close && <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-label-sm ${live ? "bg-success-container text-status-success" : "bg-surface-container-low text-primary-container"}`}>{minutes > 0 ? `Starts in ${minutes} min` : "In progress"}</span>}
      </div>
    );
  };

  /** Topic, the cancellation reason, and the amber "waiting for AmpliNxt" badge. */
  const topicBlock = (session: MentorSession) => {
    const request = requests[session.id];
    return (
      <div className="min-w-0">
        <p className="text-body-md text-on-surface font-semibold">{session.topic}</p>
        {session.cancelled && <p className="text-body-sm text-text-caption mt-0.5">{session.cancelled.reason}</p>}
        {request && (
          <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full bg-warning-container text-status-warning text-label-sm">
            <Icon name="pending" size={14} />
            <span>{`${request.type === "cancel" ? "Cancellation requested" : "New time requested"} · waiting for AmpliNxt`}</span>
          </span>
        )}
      </div>
    );
  };

  /**
   * Join (from 15 minutes before the start, when the server sends the link), a disabled Join with the opening time,
   * or the "no link yet" note.
   */
  const joinControl = (session: MentorSession, startup: MentorStartup, full: boolean) => {
    const link = safeHttpsUrl(session.link);
    const wrapClass = `flex flex-col ${full ? "flex-1" : "items-end"}`;
    const noteClass = `mt-1 text-body-sm text-text-caption ${full ? "text-center" : ""}`;
    if (!session.linkAdded) {
      return (
        <div className={wrapClass}>
          <span className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-warning-container text-status-warning text-label-md whitespace-nowrap">
            <Icon name="link_off" size={18} />
            <span>Link not added yet</span>
          </span>
          <span className={noteClass}>AmpliNxt will add it before the session</span>
        </div>
      );
    }
    const live = now >= session.start - JOIN_EARLY;
    if (live && link) {
      return (
        <div className={wrapClass}>
          <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Join session with ${startup.name} (opens in a new tab)`} className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-lg bg-primary-container text-on-primary text-label-md shadow-sm hover:bg-primary-hover whitespace-nowrap">
            <Icon name="videocam" size={18} filled />
            <span>Join</span>
          </a>
        </div>
      );
    }
    return (
      <div className={wrapClass}>
        <button type="button" disabled className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-surface-container-low text-text-caption text-label-md cursor-not-allowed whitespace-nowrap">
          <Icon name="videocam_off" size={18} />
          <span>Join</span>
        </button>
        <span className={`${noteClass} whitespace-nowrap`}>{live ? "Opening…" : `Opens ${relativeDay(session.start, now) === "Today" ? `at ${formatClock(session.start - JOIN_EARLY)}` : "15 min before start"}`}</span>
      </div>
    );
  };

  const calendar = (session: MentorSession, startup: MentorStartup, label: boolean) => (
    <AddToCalendar label={label} session={{ title: `Mentoring: ${startup.name} - ${session.topic}`, start: session.start, end: endOf(session), name: startup.name }} />
  );

  /** "Cancelled", "Notes added" or "Notes needed". */
  const pastStatus = (session: MentorSession) =>
    session.cancelled ? (
      <span className="inline-flex px-2.5 py-0.5 rounded-full bg-surface-container-low text-text-caption text-label-sm whitespace-nowrap">Cancelled</span>
    ) : session.notes ? (
      <span className="inline-flex px-2.5 py-0.5 rounded-full bg-success-container text-status-success text-label-sm whitespace-nowrap">Notes added</span>
    ) : readOnly ? (
      <span className="inline-flex px-2.5 py-0.5 rounded-full bg-surface-container-low text-text-caption text-label-sm whitespace-nowrap">No notes</span>
    ) : (
      <span className="inline-flex px-2.5 py-0.5 rounded-full bg-warning-container text-status-warning text-label-sm whitespace-nowrap">Notes needed</span>
    );

  const pastAction = (session: MentorSession, startup: MentorStartup, full: boolean) => {
    if (session.cancelled || (readOnly && !session.notes)) return null;
    const add = session.notes === false;
    return (
      <Link
        href={mentorRoutes.sessionNotes(session.id)}
        aria-label={`${add ? "Add notes" : "View notes"} for the session with ${startup.name}`}
        className={`inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg text-label-md whitespace-nowrap ${add ? "bg-primary-container text-on-primary shadow-sm hover:bg-primary-hover" : "bg-surface-container-low text-primary-container hover:bg-surface-container-high"} ${full ? "w-full" : ""}`}
      >
        <Icon name={add ? "edit_note" : "description"} size={18} />
        <span>{add ? "Add notes" : "View notes"}</span>
      </Link>
    );
  };

  const heads: Array<[string, string]> =
    tab === "upcoming"
      ? [["Startup", "py-3 px-5"], ["Topic", "py-3 px-4"], ["Date & time", "py-3 px-4"], ["Actions", "py-3 px-5 text-right"]]
      : [["Startup", "py-3 px-5"], ["Topic", "py-3 px-4"], ["Date & time", "py-3 px-4"], ["Status", "py-3 px-4"], ["Notes", "py-3 px-5 text-right"]];

  // Next session card: nearest upcoming session with a countdown, and Join (same 15-minute rule as the list).
  let nextCard: ReactNode = null;
  if (next && nextStartup) {
    const minutes = Math.round((next.start - now) / MINUTE);
    const started = now >= next.start;
    const live = now >= next.start - JOIN_EARLY;
    const soon = !started && next.start - now < 2 * HOUR;
    const link = safeHttpsUrl(next.link);
    const buttonClass = "w-full h-11 rounded-lg inline-flex items-center justify-center gap-2 text-label-md";
    nextCard = (
      <section className="relative overflow-hidden rounded-xl p-5 text-on-primary shadow-md bg-linear-to-br from-primary to-primary-container" aria-labelledby="next-name">
        <div className="absolute -right-6 -bottom-6 w-32 h-32 rounded-full bg-white/5 pointer-events-none" aria-hidden="true" />
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-label-sm uppercase tracking-wider text-white/80">Next session</span>
          <span className={`px-2 py-0.5 rounded text-label-sm ${started || soon ? "bg-warning-container text-status-warning" : "bg-white/15 text-white"}`}>
            {started ? "In progress" : soon ? "Starting soon" : relativeDay(next.start, now) || formatDayGb(next.start)}
          </span>
        </div>
        <h2 id="next-name" className="text-headline-sm">
          {nextStartup.name}
        </h2>
        <p className="text-body-sm text-white/80 mt-1">{`${next.topic} · ${next.minutes} min`}</p>
        <div className="mt-4 rounded-lg bg-white/10 px-3 py-2.5 flex items-center gap-2">
          <Icon name="timer" size={20} className="text-white/90" />
          <span className="text-label-md">
            {started ? `Started at ${formatClock(next.start)} IST` : minutes < 120 ? `Starts in ${minutes} ${minutes === 1 ? "minute" : "minutes"}` : `${formatDayGb(next.start)} · ${formatClock(next.start)} IST`}
          </span>
        </div>
        <div className="mt-4">
          {!next.linkAdded ? (
            <p className="text-body-sm text-white/90 flex items-start gap-1.5">
              <Icon name="link_off" size={18} className="shrink-0" />
              <span>Link not added yet. AmpliNxt will add it before the session.</span>
            </p>
          ) : live && link ? (
            <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Join session with ${nextStartup.name} (opens in a new tab)`} className={`${buttonClass} bg-white text-primary font-bold shadow-sm hover:bg-surface`}>
              <Icon name="videocam" size={18} filled />
              <span>Join session</span>
            </a>
          ) : (
            <button type="button" disabled className={`${buttonClass} bg-white/10 text-white/70 cursor-not-allowed`}>
              <Icon name="videocam_off" size={18} />
              <span>{live ? "Opening…" : "Join opens 15 min before"}</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8 pb-24 md:pb-12">
      {/* Title + two computed facts (sessions this week, notes still to add) */}
      <div className="mb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-headline-md text-text-heading">Sessions</h1>
          <p className="text-body-md text-text-caption mt-1">Sessions AmpliNxt has set up with your startups. All times are in IST.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-surface-card rounded-xl shadow-sm px-4 py-3 flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-surface-container-low text-secondary flex items-center justify-center">
              <Icon name="event_available" size={20} />
            </span>
            <div>
              <p className="text-body-sm text-text-caption">This week</p>
              <p className="text-label-md text-text-heading">{`${weekCount} ${weekCount === 1 ? "session" : "sessions"}`}</p>
            </div>
          </div>
          <a
            href="?tab=past"
            aria-label={`Notes to add: ${notesText}. Open past sessions.`}
            onClick={(event) => {
              event.preventDefault();
              openTab("past");
            }}
            className="bg-surface-card rounded-xl shadow-sm px-4 py-3 flex items-center gap-3 hover:shadow-md transition-shadow"
          >
            <span className="w-9 h-9 rounded-lg bg-surface-container-low text-status-warning flex items-center justify-center">
              <Icon name="edit_note" size={20} />
            </span>
            <div>
              <p className="text-body-sm text-text-caption">Notes to add</p>
              <p className="text-label-md text-text-heading">{notesText}</p>
            </div>
          </a>
        </div>
      </div>

      {/* Tabs (Upcoming · Past) + search by startup or topic */}
      <div className="mb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div role="tablist" aria-label="Sessions" className="no-scrollbar flex items-center gap-1 p-1 rounded-xl bg-surface-container-low overflow-x-auto self-start max-w-full">
          {TABS.map((t) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => openTab(t.id)}
                className={`shrink-0 h-9 px-4 rounded-lg text-label-md flex items-center gap-2 transition-colors ${on ? "bg-surface-card text-primary-container shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}
              >
                <span>{t.label}</span>
                <span className={`px-2 py-0.5 rounded-full text-label-sm ${on ? "bg-surface-container-high text-primary-container" : "bg-white/70 text-text-caption"}`}>{listFor(t.id).length}</span>
              </button>
            );
          })}
        </div>
        <div className="relative w-full md:max-w-sm">
          <Icon name="search" size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-caption pointer-events-none" />
          <label htmlFor="search" className="sr-only">
            Search by startup or topic
          </label>
          <input
            id="search"
            type="search"
            maxLength={80}
            autoComplete="off"
            placeholder="Search by startup or topic"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-4 rounded-lg bg-surface-card shadow-sm border border-border-subtle text-body-md text-on-surface placeholder:text-text-caption focus:outline-hidden focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container"
          />
        </div>
      </div>

      {/* List on the left (9 columns), side rail on the right (3 columns) on wide screens; the rail drops under the list below xl */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-9 min-w-0">
          {/* Tablet and up: table. The header cells change with the tab. */}
          <section className={`${empty ? "hidden" : "hidden md:block"} bg-surface-card rounded-xl shadow-sm`} aria-label="Sessions">
            <table className="w-full text-left">
              <thead className="bg-surface-container-low text-label-sm uppercase tracking-wider text-text-caption">
                <tr>
                  {heads.map(([label, classes], index) => (
                    <th key={label} scope="col" className={`${classes} ${index === 0 ? "rounded-tl-xl" : ""} ${index === heads.length - 1 ? "rounded-tr-xl" : ""}`}>
                      {label === "Actions" || label === "Notes" ? <span className="sr-only">{label}</span> : label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {rows.map(({ session, startup }) => (
                  <tr key={session.id} className={`${tab === "upcoming" && next?.id === session.id ? "bg-surface-container-low/60 " : ""}hover:bg-surface-container-low/50 transition-colors align-middle`}>
                    <td className="py-4 px-5">{startupBlock(session, startup)}</td>
                    <td className="py-4 px-4">{topicBlock(session)}</td>
                    <td className="py-4 px-4">{whenBlock(session)}</td>
                    {tab === "upcoming" ? (
                      <td className="py-4 px-5">
                        <div className="flex items-start justify-end gap-2">
                          {joinControl(session, startup, false)}
                          {calendar(session, startup, false)}
                          {moreMenu(session, startup)}
                        </div>
                      </td>
                    ) : (
                      <>
                        <td className="py-4 px-4">{pastStatus(session)}</td>
                        <td className="py-4 px-5 text-right">{pastAction(session, startup, false)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Phones: stacked cards */}
          {!empty && (
            <ul className="md:hidden space-y-3" aria-label="Sessions">
              {rows.map(({ session, startup }) => {
                const action = tab === "past" ? pastAction(session, startup, true) : null;
                return (
                  <li key={session.id} className="bg-surface-card rounded-xl shadow-sm p-4">
                    <div className="flex items-start justify-between gap-3">
                      {startupBlock(session, startup, true)}
                      {tab === "upcoming" ? moreMenu(session, startup) : pastStatus(session)}
                    </div>
                    <div className="mt-3 p-3 rounded-lg bg-surface-container-low">
                      <p className="flex items-center gap-1.5 text-label-sm uppercase tracking-wider text-text-caption mb-1">
                        <Icon name="topic" size={14} className="text-primary-container" />
                        <span>Topic</span>
                      </p>
                      {topicBlock(session)}
                      {whenBlock(session, "mt-2 pt-2 border-t border-border-subtle")}
                    </div>
                    {tab === "upcoming" ? (
                      <div className="mt-3 flex items-start gap-2">
                        {joinControl(session, startup, true)}
                        {calendar(session, startup, true)}
                      </div>
                    ) : (
                      action && <div className="mt-3">{action}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {/* Empty state: nothing in this tab, or no search match */}
          {empty && (
            <MentorEmpty
              art={!searching && tab === "upcoming" ? "sessions" : undefined}
              icon={searching ? "search_off" : tabInfo.empty[0]}
              title={searching ? `No sessions match "${query.trim()}"` : tabInfo.empty[1]}
              text={searching ? "Check the spelling or clear the search." : tabInfo.empty[2]}
            >
              {searching && (
                <button type="button" onClick={() => setQuery("")} className="mt-4 h-10 px-4 rounded-lg bg-surface-container-low text-primary-container text-label-md hover:bg-surface-container-high">
                  Clear search
                </button>
              )}
            </MentorEmpty>
          )}

          <p className="mt-4 px-4 py-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
            <Icon name="info" size={18} className="text-secondary shrink-0" />
            <span>AmpliNxt sets the time and meeting link for every session. Join opens 15 minutes before the start.{!readOnly && " Need a change? Use the ⋮ menu to send a request to AmpliNxt."}</span>
          </p>
        </div>

        {/* Side rail: the next session card and the conflict-of-interest reminder */}
        <aside className="xl:col-span-3 flex flex-col gap-4" aria-label="Session summary">
          {nextCard}
          <div className="bg-surface-container-low rounded-xl p-4 flex items-start gap-3">
            <Icon name="policy" size={20} className="text-on-surface-variant mt-0.5 shrink-0" />
            <div className="text-body-sm text-on-surface-variant">
              <p>
                <span className="font-semibold text-text-heading">Conflict of interest?</span> Tell AmpliNxt about any ties to a startup&apos;s customers or competitors before the session.
              </p>
            </div>
          </div>
        </aside>
      </div>

      <SessionRequestSheet target={target} onClose={closeSheet} onSend={send} />
    </div>
  );
}
