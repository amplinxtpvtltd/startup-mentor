"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CraneArrival } from "@/components/motion/CraneArrival";
import { SmallScene } from "@/components/motion/SiteScene";
import { Icon } from "@/components/ui/Icon";
import { useOpenNotifications } from "@/components/portal/portal-ui";
import { daysUntilIst, formatDayDate, formatDayMonth, formatDayOfMonth, formatMonthShort, formatTime, formatWeekdayShort } from "@/lib/datetime";
import { startupRoutes } from "@/lib/portal/routes";
import { usePortalSession, useStartupSession } from "@/lib/portal/session-context";
import type { StartupAccess } from "@/lib/portal/types";
import type { ReviewDashboard as ReviewData } from "@/lib/startup/dashboard";
import { confirmPrimaryRoundAttendance } from "@/lib/startup/dashboardActions";
import { DocumentsBanner } from "@/components/startup/application/DocumentsBanner";
import { StatusTracker, type TrackerStage } from "./StatusTracker";
import { NotificationsCard } from "./NotificationsCard";

/** Position of each access state in the six-stage tracker, its words in the pill, and the line under the tracker. */
const IN_REVIEW = "AmpliNxt is reviewing your application. You'll be told here and by email when your status changes.";
const STAGE_OF: Partial<Record<StartupAccess, { index: number; label: string; info: string }>> = {
  SUBMITTED: { index: 1, label: "Submitted", info: IN_REVIEW },
  UNDER_REVIEW: { index: 2, label: "Under review", info: IN_REVIEW },
  SHORTLISTED: { index: 3, label: "Shortlisted", info: IN_REVIEW },
  WAITLISTED: { index: 4, label: "Waitlisted", info: "You are on the waitlist. AmpliNxt will tell you here and by email if a place opens up." },
  NOT_SELECTED: { index: 4, label: "Not selected", info: "Your startup was not selected this time. Open the details to see the reason." },
};

/**
 * Dashboard while the application is being reviewed (Startup PRD S-09, access
 * state UNDER_REVIEW): greeting, status tracker, "next action" (confirm
 * attendance for the Primary Round), latest notifications, upcoming round and
 * a teaser of what unlocks after onboarding.
 *
 * Relative texts ("In 3 days") are worked out from `data.preparedAt` (the time the
 * server prepared the data), so they are the same on the server and in the browser.
 */
export function ReviewDashboard({ data }: { data: ReviewData }) {
  const { user, access } = useStartupSession();
  const stage = STAGE_OF[access] ?? { index: 2, label: "Under review", info: IN_REVIEW };
  /** The decision is published: no round is waiting any more, and the details link opens the decision. */
  const decided = stage.index === 4;
  const openNotifications = useOpenNotifications();
  const { notifications } = usePortalSession();

  const router = useRouter();

  // Confirmed = the server says so, or the server just accepted the click on this visit.
  const [justConfirmed, setJustConfirmed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState(false);
  const confirmed = data.attendanceConfirmed || justConfirmed;

  /** Records attendance on the server, then reloads the page data so every card agrees. */
  async function handleConfirm() {
    setConfirming(true);
    setConfirmError(false);
    try {
      await confirmPrimaryRoundAttendance();
      setJustConfirmed(true);
      router.refresh();
    } catch {
      setConfirmError(true); // shown under the button; the person can try again
    } finally {
      setConfirming(false);
    }
  }

  const stages: TrackerStage[] = [
    { label: "Registered", note: formatDayMonth(data.registered) },
    { label: "Submitted", note: formatDayMonth(data.submitted) },
    { label: "Under review", note: stage.index === 2 ? "Current" : undefined },
    { label: "Shortlisted", note: stage.index === 3 ? "Current" : undefined },
    { label: "Decision", note: decided ? stage.label : undefined },
    { label: "Onboarded" },
  ];

  // Null until AmpliNxt schedules the Primary Round: the page then says so instead of showing a date.
  const round = decided ? null : data.round;

  // "In 3 days" badge on the next action.
  const daysLeft = Math.max(0, daysUntilIst(round ?? data.preparedAt, data.preparedAt));
  const dueText = daysLeft === 0 ? "Today" : daysLeft === 1 ? "Tomorrow" : `In ${daysLeft} days`;

  return (
    <>
      <CraneArrival />
      {/* 1. Greeting */}
      <section className="relative isolate flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <SmallScene place="strip" drop={24} />
        <div className="min-w-0">
          <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Hi {user.firstName}, welcome back</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-title text-text-heading">{user.startupName}</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-warning-container text-status-warning text-label-sm">
              <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-status-warning" />
              {stage.label}
            </span>
          </div>
        </div>
        <p className="text-body-sm text-text-caption">
          Reference ID <span className="text-label-md text-primary select-all">{data.refId}</span>
        </p>
      </section>

      {/* Shown only while AmpliNxt waits for documents */}
      {data.documentsNote && <DocumentsBanner note={data.documentsNote} />}

      {/* 2. Status tracker */}
      <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-6" aria-labelledby="status-h">
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2 id="status-h" className="text-title sm:text-headline-sm text-text-heading">
            Application status
          </h2>
          <Link href={`${startupRoutes.application}#${decided ? "decision" : "track"}`} className="text-label-md text-primary-container hover:underline shrink-0">
            View details
          </Link>
        </div>
        <StatusTracker stages={stages} current={stage.index} />
        <p className="mt-5 flex items-start gap-2 p-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant">
          <Icon name="info" size={18} className="text-primary-container shrink-0" />
          {stage.info}
        </p>
      </section>

      {/* 3. Next action: only when there is a round to confirm */}
      {round !== null && (
      <section className="relative bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-6 overflow-hidden" aria-labelledby="action-h">
        <span aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary-container" />
        <div className="pl-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3 sm:gap-4 min-w-0">
            <span className="hidden sm:flex w-12 h-12 rounded-full bg-surface-container text-primary-container items-center justify-center shrink-0">
              <Icon name="calendar_month" size={24} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-label-sm uppercase tracking-wider text-primary-container">Next action</span>
                {!confirmed && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-status-warning text-label-sm">
                    <Icon name="schedule" size={13} />
                    {dueText}
                  </span>
                )}
              </div>
              <h3 id="action-h" className="mt-1 text-title sm:text-headline-sm text-text-heading">
                Confirm attendance for Primary Round
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-body-md text-text-caption">
                <span className="inline-flex items-center gap-1 text-on-surface">
                  <Icon name="event" size={16} className="text-primary-container" />
                  {formatDayDate(round)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="schedule" size={16} className="text-outline" />
                  {formatTime(round)} IST
                </span>
                <span className="inline-flex items-center gap-1 text-secondary">
                  <Icon name="videocam" size={16} />
                  Online
                </span>
              </div>
              {confirmed && (
                <p className="mt-2 text-body-sm text-status-success">
                  Attendance confirmed. The Join link opens 15 minutes before the start, under Application &amp; Selection.
                </p>
              )}
              {confirmError && (
                <p role="alert" className="mt-2 text-body-sm text-status-error">
                  Could not confirm your attendance. Please try again.
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirmed || confirming}
            className={`w-full lg:w-auto h-11 px-6 rounded-lg text-on-primary text-label-md flex items-center justify-center gap-2 shadow-sm transition-colors shrink-0 ${
              confirmed ? "bg-status-success cursor-default" : "bg-primary-container hover:bg-primary-hover disabled:opacity-60"
            }`}
          >
            <Icon name={confirmed ? "check_circle" : "how_to_reg"} size={18} />
            {confirmed ? "Attendance confirmed" : "Confirm attendance"}
          </button>
        </div>
      </section>
      )}

      {/* 4. Cards row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Notifications (latest 5). Hidden on phones: phones use the header bell instead. */}
        <NotificationsCard notifications={notifications.slice(0, 5)} onViewAll={openNotifications} />

        {/* Upcoming sessions */}
        <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-5 flex flex-col" aria-labelledby="events-h">
          <h2 id="events-h" className="text-title text-text-heading mb-3">
            Upcoming sessions
          </h2>
          {round !== null ? (
          <Link href={`${startupRoutes.application}#rounds`} className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors">
            <span aria-hidden="true" className="flex flex-col items-center justify-center w-12 h-12 rounded-lg bg-primary-container text-on-primary shrink-0">
              <span className="text-label-sm uppercase leading-none">{formatMonthShort(round)}</span>
              <span className="text-headline-sm leading-tight">{formatDayOfMonth(round)}</span>
            </span>
            <span className="min-w-0">
              <span className="block text-label-md text-text-heading">Primary Round</span>
              <span className="block text-body-sm text-text-caption mt-0.5">{formatWeekdayShort(round)}, {formatTime(round)} IST · Online</span>
              <span className="block text-body-sm text-text-caption mt-0.5">Selection round</span>
            </span>
          </Link>
          ) : (
            <p className="p-3 rounded-lg bg-surface-container-low text-body-md text-on-surface-variant">{decided ? "No session is scheduled." : "No session is scheduled yet. AmpliNxt will tell you here and by email."}</p>
          )}
          <p className="mt-3 text-body-sm text-text-caption">Boot camp and mentoring sessions will show here after onboarding.</p>
        </section>

        {/* Locked feature teaser (before onboarding) */}
        <section className="bg-surface-container-low rounded-xl border border-border-subtle p-4 sm:p-5 flex flex-col md:col-span-2 lg:col-span-1" aria-labelledby="locked-h">
          <div className="flex items-center gap-3 mb-3">
            <span className="w-10 h-10 rounded-full bg-surface-card text-primary-container flex items-center justify-center shadow-sm shrink-0">
              <Icon name="lock" size={24} />
            </span>
            <h2 id="locked-h" className="text-title text-text-heading">
              Unlocks after onboarding
            </h2>
          </div>
          <p className="text-body-sm text-text-caption mb-3">Selected startups get these once onboarding is complete.</p>
          <ul className="flex flex-col gap-2">
            {[
              { icon: "school", label: "Boot Camp" },
              { icon: "supervisor_account", label: "Mentors" },
              { icon: "handshake", label: "Investor Connect" },
            ].map((item) => (
              <li key={item.label} className="flex items-center gap-2.5 px-3 h-10 rounded-lg bg-surface-card text-body-md text-on-surface-variant">
                <Icon name={item.icon} size={18} className="text-outline" />
                <span className="flex-1">{item.label}</span>
                <Icon name="lock" size={16} className="text-outline-variant" />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
