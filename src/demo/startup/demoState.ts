/**
 * PROTOTYPE ONLY – remove before release
 *
 * The Startup demo's "access state" switch and its demo dates, ported from
 * code/startup/demo-state.js.
 *
 * In the real product the server sends the access state, dates and reference ID
 * for the signed-in startup (Startup PRD §2.2). This file only lets reviewers
 * step through the states without a real access change.
 *
 * The switch has 3 levels, saved in localStorage ("aeco.demo.unlocked"):
 *   0  UNDER_REVIEW  everything locked except Dashboard, Application, Profile
 *   1  SELECTED      Onboarding opens. If the onboarding documents were already
 *                    marked "verified" on the Onboarding page, it moves on to ONBOARDED
 *                    like the real flow.
 *   2  ONBOARDED     every feature is open (Boot Camp, Mentors, Investor Connect)
 */
import { DAY, HOUR, istAt } from "@/lib/datetime";
import { startupRoutes } from "@/lib/portal/routes";
import type { PortalNotification, StartupAccess } from "@/lib/portal/types";
import { readStored, writeStored } from "@/lib/storage";

export type DemoLevel = 0 | 1 | 2;

const UNLOCK_KEY = "demo.unlocked";
/** The Onboarding page saves `{ status: "verified" }` here once its documents are approved (demo). */
export const ONBOARDING_KEY = "onboarding";
/** The registration wizard saves the submit time here (ISO text). */
export const SUBMITTED_AT_KEY = "registration.submittedAt";
/** Event sent when the switch changes, so the shell and pages update without a reload. */
export const DEMO_CHANGED_EVENT = "aeco:demo-changed";

/** Reads the saved switch level. An old saved value `true` counts as level 2. */
export function readDemoLevel(): DemoLevel {
  const raw = readStored<unknown>(UNLOCK_KEY, 0);
  return raw === true ? 2 : raw === 1 || raw === 2 ? raw : 0;
}

/** Saves the switch level and tells the shell and pages. */
export function writeDemoLevel(level: DemoLevel): void {
  writeStored(UNLOCK_KEY, level);
  window.dispatchEvent(new Event(DEMO_CHANGED_EVENT));
}

/** True once the Onboarding page marked the documents as verified. */
export function readOnboardingVerified(): boolean {
  return readStored<{ status?: string } | null>(ONBOARDING_KEY, null)?.status === "verified";
}

/** Turns the switch level into the access state the server would send. */
export function accessFromLevel(level: DemoLevel, verified: boolean): StartupAccess {
  if (level === 0) return "UNDER_REVIEW";
  return level === 2 || verified ? "ONBOARDED" : "SELECTED";
}

/** Demo dates, always relative to today so screens never look out of date. */
export interface StartupDemoDates {
  /** When the application was submitted. */
  submitted: number;
  /** When the account was registered (the day before). */
  registered: number;
  /** Primary Round of the "under review" demo: 3 days from today, 11:00 AM IST. */
  round: number;
  /** Demo reference ID. The server issues the real one. */
  refId: string;
}

/**
 * Builds the demo dates. `submittedIso` is the submit time the registration
 * wizard saved in this browser (client only); without it the demo uses
 * "2 days ago, 3:23:17 PM", a fixed time of day so the reference ID stays the
 * same on every reload.
 */
export function buildStartupDemoDates(now: number = Date.now(), submittedIso?: string | null): StartupDemoDates {
  let submitted = submittedIso ? new Date(submittedIso).getTime() : NaN;
  if (Number.isNaN(submitted)) submitted = istAt(-2, 15, 23, now) + 17_000;
  return {
    submitted,
    registered: submitted - DAY,
    round: istAt(3, 11, 0, now),
    refId: `AECO-${new Date(submitted).getUTCFullYear()}-${String(submitted % 100000).padStart(5, "0")}`,
  };
}

/** Notifications for each access state (Startup PRD §7.2). `category` is the filter chip. Names are fictional. */
export function buildStartupNotifications(access: StartupAccess, now: number = Date.now()): PortalNotification[] {
  const dates = buildStartupDemoDates(now, null);

  if (access === "SELECTED") {
    // Documents not verified yet, so no Boot Camp / Mentors / Investor notifications.
    return [
      { id: "selected", category: "application", icon: "celebration", tone: "text-status-success bg-surface-container-low", title: "You've been selected", body: "Sign, stamp and upload your onboarding documents to unlock full access.", at: now - 3 * HOUR, href: startupRoutes.onboarding },
    ];
  }

  if (access === "ONBOARDED") {
    return [
      { id: "mentor", category: "mentoring", icon: "person_check", tone: "text-primary-container bg-surface-container", title: "Session request accepted", body: "AmpliNxt scheduled your session with Rahul Desai.", at: now - 1 * HOUR, href: startupRoutes.mentors },
      { id: "bootcamp", category: "program", icon: "school", tone: "text-secondary bg-surface-container-low", title: "Boot camp session published", body: "Unit economics and pricing for ConTech — you are registered.", at: now - 26 * HOUR, href: startupRoutes.bootCamp },
      { id: "investor", category: "investors", icon: "handshake", tone: "text-primary-container bg-surface-container", title: "Investor meeting arranged", body: "AmpliNxt set up a meeting with Arjun Mehta, Example Capital (demo).", at: now - 30 * HOUR, href: startupRoutes.investorConnect },
      { id: "verified", category: "program", icon: "verified", tone: "text-status-success bg-surface-container-low", title: "Onboarding documents verified", body: "Welcome aboard — Boot Camp, Mentors and Investor Connect are now open.", at: now - 72 * HOUR, href: startupRoutes.onboarding, read: true },
    ];
  }

  // UNDER_REVIEW (and the other early states in this demo)
  const roundShort = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(dates.round);
  return [
    { id: "round", category: "application", icon: "event", tone: "text-status-warning bg-warning-container", title: "Primary Round scheduled", body: `Your Primary Round is on ${roundShort}, 11:00 AM IST. Please confirm attendance.`, at: now - 2 * HOUR, href: `${startupRoutes.application}#rounds` },
    { id: "review", category: "application", icon: "manage_search", tone: "text-primary-container bg-surface-container", title: "Application under review", body: "AmpliNxt has started reviewing your application.", at: now - 5 * HOUR, href: `${startupRoutes.application}#track` },
    { id: "submitted", category: "application", icon: "receipt_long", tone: "text-status-success bg-surface-container-low", title: "Application submitted", body: "Receipt with your reference ID was sent to your email.", at: dates.submitted, href: `${startupRoutes.application}#track` },
    { id: "welcome", category: "program", icon: "waving_hand", tone: "text-secondary bg-surface-container-low", title: "Welcome to AECO Collective", body: "Your account is ready.", at: dates.registered, href: startupRoutes.profile, read: true },
  ];
}
