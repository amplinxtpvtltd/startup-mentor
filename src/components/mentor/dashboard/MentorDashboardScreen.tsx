"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { AddToCalendar } from "@/components/mentor/AddToCalendar";
import { DAY, MINUTE } from "@/lib/datetime";
import { formatClock, formatDateGb, formatTodayLong, formatWhen } from "@/lib/mentor/format";
import type { MentorData } from "@/lib/mentor/types";
import { mentorRoutes } from "@/lib/portal/routes";
import { useMentorSession } from "@/lib/portal/session-context";
import { safeHttpsUrl } from "@/lib/safeUrl";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: what the demo mentor saved in this browser (notes, capacity).
import { mergeSavedNotes, readCapacity } from "@/demo/mentor/mentorStore";

/** "Join" turns on this long before the start (PRD M-16). */
const JOIN_EARLY = 15 * MINUTE;
/** How often "Starts in N min" and Join are refreshed while the page stays open. */
const CLOCK_TICK_MS = 30_000;

interface NextAction {
  title: string;
  text: string;
  when: string;
  label: string;
  href: string;
  icon: string;
}

/**
 * Mentor dashboard (Mentor PRD M-16): greeting, three summary cards, the most important next
 * action, and the next three upcoming sessions.
 */
export function MentorDashboardScreen({ data }: { data: MentorData }) {
  const { user } = useMentorSession();
  const mounted = useMounted();
  const [now, setNow] = useState(data.now);

  // Refresh the clock every 30 s so session timing and the Join button stay right while the page is open.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // PROTOTYPE ONLY – remove before release: notes saved in this browser and the saved capacity (the server holds both in production).
  const sessions = useMemo(() => (mounted ? mergeSavedNotes(data.sessions) : data.sessions), [mounted, data.sessions]);
  const capacity = mounted ? readCapacity() : 4;

  const startupOf = (id: string) => data.startups.find((s) => s.id === id);
  const upcoming = sessions.filter((s) => s.start + s.minutes * MINUTE > now && !s.cancelled).sort((a, b) => a.start - b.start);
  const newAssignments = data.assignments.filter((a) => a.status === "new");
  const activeCount = data.assignments.filter((a) => a.status === "active").length;
  const thisWeek = upcoming.filter((s) => s.start < now + 7 * DAY);

  // Summary cards: icon, number, label, one real detail (computed, never made up), link to the page.
  const cards = [
    { label: "New requests", icon: "inbox", count: newAssignments.length, href: mentorRoutes.requests, tone: "text-primary-container", detail: newAssignments.length ? "Assigned by AmpliNxt" : "Nothing new", wide: false },
    { label: "Upcoming sessions", icon: "event_available", count: upcoming.length, href: mentorRoutes.sessions, tone: "text-secondary", detail: `${thisWeek.length} this week`, wide: false },
    { label: "Active startups", icon: "rocket_launch", count: activeCount, href: `${mentorRoutes.requests}?tab=active`, tone: "text-primary-container", detail: `You mentor up to ${capacity}`, wide: true },
  ];

  // Next action: 1) a newly assigned startup (read its goal), 2) a past session without notes (add notes).
  const actions: NextAction[] = [];
  for (const assignment of newAssignments) {
    const startup = startupOf(assignment.startupId);
    if (!startup) continue;
    actions.push({ title: `New startup assigned: ${startup.name}`, text: `Goal: ${assignment.goal}`, when: `Assigned ${formatDateGb(assignment.assignedAt)}`, label: "View startup", href: mentorRoutes.request(assignment.id), icon: "assignment_ind" });
  }
  for (const session of sessions.filter((s) => s.start + s.minutes * MINUTE < now && s.notes === false)) {
    const startup = startupOf(session.startupId);
    if (!startup) continue;
    actions.push({ title: `Add notes for your session with ${startup.name}`, text: `${session.topic} · ${formatWhen(session.start, now)}`, when: "Notes not added", label: "Add notes", href: mentorRoutes.sessionNotes(session.id), icon: "edit_note" });
  }
  const [mainAction, ...otherActions] = actions;

  const shown = upcoming.slice(0, 3);

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8 pb-24 md:pb-12">
      {/* Greeting: "Hi {name}", the role underneath, today's date (IST) on desktop */}
      <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-headline-md text-text-heading">{`Hi ${user.firstName}`}</h1>
          </div>
          <p className="text-body-md text-text-caption mt-1">{user.subtitle}</p>
        </div>
        <p className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-card shadow-sm text-label-md text-on-surface-variant">
          <Icon name="calendar_today" size={18} className="text-secondary" />
          <span>{formatTodayLong(now)}</span>
        </p>
      </div>

      {/* Three summary cards: 3 across from tablet up; on phones 2 and the third full width */}
      <section aria-label="Summary" className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-5">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            aria-label={`${card.count} ${card.label}. ${card.detail}`}
            className={`group bg-surface-card rounded-xl shadow-sm p-4 sm:p-5 flex flex-col gap-3 hover:shadow-md transition-shadow ${card.wide ? "col-span-2 sm:col-span-1" : ""}`}
          >
            <div className="flex items-center justify-between">
              <span className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-surface-container-low flex items-center justify-center ${card.tone}`}>
                <Icon name={card.icon} size={20} />
              </span>
              <span className="text-number text-text-heading">{card.count}</span>
            </div>
            <div>
              <p className="text-label-md text-text-heading">{card.label}</p>
              <p className="text-body-sm mt-0.5 text-text-caption">{card.detail}</p>
            </div>
          </Link>
        ))}
      </section>

      {/* Next action: the most important thing to do now, with a gradient band on the left */}
      {mainAction && (
        <section className="relative bg-surface-card rounded-xl shadow-sm overflow-hidden mb-5" aria-labelledby="next-title">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-linear-to-b from-gradient-start to-gradient-end" />
          <div className="p-5 pl-6 sm:pl-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <span className="hidden sm:flex w-10 h-10 rounded-lg bg-surface-container-low text-primary-container items-center justify-center shrink-0">
                <Icon name={mainAction.icon} size={22} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-primary-container text-label-sm uppercase tracking-wider">Next action</span>
                  <span className="text-body-sm text-text-caption">{mainAction.when}</span>
                </div>
                <h2 id="next-title" className="text-headline-sm text-text-heading">
                  {mainAction.title}
                </h2>
                <p className="text-body-md text-on-surface-variant mt-0.5">{mainAction.text}</p>
              </div>
            </div>
            <Link href={mainAction.href} className="inline-flex items-center justify-center gap-1.5 h-11 md:h-10 px-5 rounded-lg bg-primary-container text-on-primary text-label-md shadow-sm hover:bg-primary-hover shrink-0">
              <span>{mainAction.label}</span>
              <Icon name="arrow_forward" size={18} />
            </Link>
          </div>
          {/* Other actions: one line each with a text link */}
          {otherActions.map((action) => (
            <div key={action.href} className="mx-5 ml-6 sm:ml-7 py-3 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-body-md text-on-surface-variant flex items-center gap-2 min-w-0">
                <Icon name={action.icon} size={18} className="text-text-caption shrink-0" />
                <span className="truncate">{action.title}</span>
              </p>
              <Link href={action.href} className="inline-flex items-center gap-0.5 text-label-md text-secondary hover:text-primary hover:underline shrink-0">
                <span>{action.label}</span>
                <Icon name="chevron_right" size={18} />
              </Link>
            </div>
          ))}
        </section>
      )}

      {/* Upcoming sessions: Join (live 15 min before the start) or Add to calendar */}
      <section aria-labelledby="sessions-title">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <h2 id="sessions-title" className="text-headline-sm text-text-heading">
              Upcoming sessions
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-primary-container text-label-sm">{`${upcoming.length} total`}</span>
          </div>
          <Link href={mentorRoutes.sessions} className="inline-flex items-center gap-0.5 text-label-md text-secondary hover:text-primary hover:underline">
            <span>View all</span>
            <Icon name="chevron_right" size={18} />
          </Link>
        </div>
        <ul className="space-y-3">
          {shown.length === 0 && <li className="p-6 rounded-xl bg-surface-card shadow-sm text-center text-body-md text-text-caption">No sessions scheduled. AmpliNxt will add them here.</li>}
          {shown.map((session, index) => {
            const startup = startupOf(session.startupId);
            if (!startup) return null;
            const live = now >= session.start - JOIN_EARLY;
            const soon = index === 0 && session.start - now < 2 * 60 * MINUTE; // first session within 2 hours: show Join (live or not yet)
            const minutes = Math.round((session.start - now) / MINUTE);
            const link = safeHttpsUrl(session.link);
            return (
              <li key={session.id} className="bg-surface-card rounded-xl shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-11 h-11 rounded-lg flex items-center justify-center text-label-md shrink-0 ${soon ? "bg-primary-container text-on-primary" : "bg-surface-container-low text-primary-container"}`}>{startup.initials}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-label-md text-text-heading">{startup.name}</span>
                      <span className="px-2 py-0.5 rounded bg-surface-container-low text-on-surface-variant text-label-sm">{session.topic}</span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant mt-1 flex items-center gap-1.5 flex-wrap">
                      <Icon name="schedule" size={16} className="text-secondary" />
                      <span className="font-semibold text-on-surface">{formatWhen(session.start, now)}</span>
                      <span>{`· ${session.minutes} min`}</span>
                      {soon && <span className={`px-2 py-0.5 rounded-full text-label-sm ${live ? "bg-success-container text-status-success" : "bg-surface-container-low text-primary-container"}`}>{minutes > 0 ? `Starts in ${minutes} min` : "In progress"}</span>}
                    </p>
                  </div>
                </div>
                {soon && live && link ? (
                  <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Join session with ${startup.name}`} className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-lg bg-primary-container text-on-primary text-label-md shadow-sm hover:bg-primary-hover w-full sm:w-auto shrink-0">
                    <Icon name="videocam" size={18} />
                    <span>Join</span>
                  </a>
                ) : soon ? (
                  <button type="button" disabled className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-surface-container-low text-text-caption text-label-md cursor-not-allowed w-full sm:w-auto shrink-0">
                    <Icon name="videocam" size={18} />
                    <span>{live ? "Meeting link not added yet" : `Join opens at ${formatClock(session.start - JOIN_EARLY)}`}</span>
                  </button>
                ) : (
                  <AddToCalendar
                    label
                    full
                    session={{ title: `Mentoring: ${startup.name} - ${session.topic}`, start: session.start, end: session.start + session.minutes * MINUTE, link: session.link, name: startup.name }}
                  />
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 px-4 py-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
          <Icon name="info" size={18} className="text-secondary shrink-0" />
          <span>AmpliNxt sets the time and meeting link for every session. Join opens 15 minutes before the start.</span>
        </p>
      </section>
    </div>
  );
}
