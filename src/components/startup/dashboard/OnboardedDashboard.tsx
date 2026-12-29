"use client";

import Link from "next/link";
import { useState } from "react";
import { CraneArrival } from "@/components/motion/CraneArrival";
import { CountUp } from "@/components/motion/CountUp";
import { SmallScene } from "@/components/motion/SiteScene";
import { Icon } from "@/components/ui/Icon";
import { formatDayShort, formatDayOfMonth, formatMonthShort, formatTime } from "@/lib/datetime";
import { startupRoutes } from "@/lib/portal/routes";
import { useStartupSession } from "@/lib/portal/session-context";
import type { DashboardSession, OnboardedDashboard as OnboardedData } from "@/lib/startup/dashboard";
import type { OnboardingProgress } from "@/lib/startup/onboarding";
import { OnboardingCard } from "./OnboardingCard";

type SessionFilter = "all" | DashboardSession["type"];

const FILTERS: Array<{ value: SessionFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "bootcamp", label: "Boot Camp" },
  { value: "mentoring", label: "Mentoring" },
];

/**
 * Dashboard for selected / onboarded startups (Startup PRD S-09): greeting,
 * onboarding card, three summary numbers and the upcoming sessions with a
 * Boot Camp / Mentoring filter. Notifications open from the header bell here.
 *
 * `onboarding` is the progress of the onboarding documents (the card shows it).
 */
export function OnboardedDashboard({ data, onboarding }: { data: OnboardedData; onboarding: OnboardingProgress }) {
  const { user, access } = useStartupSession();
  const [filter, setFilter] = useState<SessionFilter>("all");
  const shown = data.sessions.filter((s) => filter === "all" || s.type === filter);
  const onboarded = access === "ONBOARDED";

  return (
    <>
      <CraneArrival />
      {/* 1. Greeting */}
      <section className="relative isolate min-w-0">
        <SmallScene place="strip" drop={24} />
        <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Hi {user.firstName}, welcome back</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-title text-text-heading">{user.startupName}</span>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-sm ${onboarded ? "bg-status-success/10 text-status-success" : "bg-surface-container-high text-primary-container"}`}>
            <Icon name={onboarded ? "verified" : "how_to_reg"} size={14} filled />
            {onboarded ? "Onboarded" : "Selected"}
          </span>
        </div>
      </section>

      {/* 1b. Onboarding card */}
      <OnboardingCard progress={onboarding} />

      {/* 2. Quick stats: each card opens its page. On phones the 3rd card is full width. */}
      <section aria-label="Summary" className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
        <StatCard
          href={`${startupRoutes.mentors}#my`}
          label="Mentors connected"
          value={data.stats.mentorsConnected}
          note={`${data.stats.pendingRequests} session request${data.stats.pendingRequests === 1 ? "" : "s"} pending`}
          icon="supervisor_account"
          iconClass="text-primary-container"
        />
        <StatCard
          href={startupRoutes.sessions}
          label="Sessions completed"
          value={data.stats.sessionsCompleted}
          note="Boot camp + mentoring"
          icon="event_available"
          iconClass="text-secondary"
        />
        <StatCard
          href={startupRoutes.investorConnect}
          label="Investor meetings"
          value={data.stats.investorMeetings}
          note="Upcoming · arranged by AmpliNxt"
          icon="handshake"
          iconClass="text-primary-container"
          className="col-span-2 sm:col-span-1"
        />
      </section>

      {/* 3. Upcoming sessions */}
      <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-5" aria-labelledby="sessions-h">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 id="sessions-h" className="text-title sm:text-headline-sm text-text-heading">
            Upcoming sessions
          </h2>
          <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-lg" role="group" aria-label="Filter sessions">
            {FILTERS.map((item) => {
              const on = filter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(item.value)}
                  className={`px-3 h-8 rounded-md text-label-sm transition-colors ${on ? "bg-surface-card text-primary-container shadow-sm" : "text-on-surface-variant hover:text-primary-container"}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
        <ul className="flex flex-col gap-3">
          {shown.map((session) => (
            <SessionRow key={session.id} session={session} />
          ))}
          {shown.length === 0 && <li className="text-body-md text-text-caption text-center py-6">No upcoming sessions.</li>}
        </ul>
      </section>
    </>
  );
}

/** One summary card (number + label + small note). */
function StatCard({
  href,
  label,
  value,
  note,
  icon,
  iconClass,
  className = "",
}: {
  href: string;
  label: string;
  value: number;
  note: string;
  icon: string;
  iconClass: string;
  className?: string;
}) {
  return (
    <Link href={href} className={`group bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-5 hover:shadow-md transition-shadow ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-body-sm sm:text-label-sm sm:uppercase sm:tracking-wider text-text-caption">{label}</span>
        <span className={`w-9 h-9 rounded-lg bg-surface-container-low flex items-center justify-center shrink-0 ${iconClass}`}>
          <Icon name={icon} />
        </span>
      </div>
      <p className="text-headline-md sm:text-headline-lg text-text-heading mt-1">
        <CountUp value={value} />
      </p>
      <p className="text-body-sm text-text-caption mt-1">{note}</p>
    </Link>
  );
}

/** One upcoming session: date tile, type tag, time, title, who, status. */
function SessionRow({ session }: { session: DashboardSession }) {
  const isBootcamp = session.type === "bootcamp";
  return (
    <li>
      <Link href={session.href} className="flex items-center gap-3 sm:gap-4 p-3 rounded-lg border border-border-subtle hover:bg-surface-container-low transition-colors">
        <span
          aria-hidden="true"
          className={`flex flex-col items-center justify-center w-14 h-14 rounded-lg shrink-0 ${isBootcamp ? "bg-primary-container text-on-primary" : "bg-surface-container text-primary-container"}`}
        >
          <span className="text-label-sm uppercase leading-none">{formatMonthShort(session.at)}</span>
          <span className="text-headline-sm leading-tight">{formatDayOfMonth(session.at)}</span>
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className={`px-2 py-0.5 rounded-full text-label-sm ${isBootcamp ? "bg-surface-container-high text-primary-container" : "bg-secondary-container/50 text-secondary"}`}>
              {isBootcamp ? "Boot Camp" : "Mentoring"}
            </span>
            <span className="text-body-sm text-text-caption">
              {formatDayShort(session.at)} · {formatTime(session.at)} IST · Online
            </span>
          </span>
          <span className="block text-label-md text-text-heading mt-1 truncate">{session.title}</span>
          <span className="block text-body-sm text-text-caption mt-0.5 truncate">{session.who}</span>
        </span>
        <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-success/10 text-status-success text-label-sm shrink-0">
          <Icon name="check_circle" size={14} />
          {session.status}
        </span>
      </Link>
    </li>
  );
}
