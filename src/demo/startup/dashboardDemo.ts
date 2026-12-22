/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake data for the Startup dashboard, ported from code/startup/dashboard.html.
 * Dates are relative to today so the screen never looks out of date. Names are fictional.
 *
 * The demo remembers "attendance confirmed" in browser storage (key
 * "aeco.dashboard.primaryRoundConfirmed"). Production keeps it on the server.
 */
import { istAt } from "@/lib/datetime";
import { startupRoutes } from "@/lib/portal/routes";
import type { OnboardedDashboard, ReviewDashboard } from "@/lib/startup/dashboard";
import { writeStored } from "@/lib/storage";
import { buildStartupDemoDates } from "./demoState";

/** Browser-storage key of the demo "attendance confirmed" flag. */
export const ATTENDANCE_CONFIRMED_KEY = "dashboard.primaryRoundConfirmed";

/** Data of the "under review" view. `submittedIso` is the submit time saved by the registration wizard, if any. */
export function demoReviewDashboard(now: number, submittedIso?: string | null): ReviewDashboard {
  const dates = buildStartupDemoDates(now, submittedIso);
  return {
    preparedAt: now,
    refId: dates.refId,
    registered: dates.registered,
    submitted: dates.submitted,
    round: dates.round,
    attendanceConfirmed: false,
  };
}

/** Data of the "onboarded" view. */
export function demoOnboardedDashboard(now: number): OnboardedDashboard {
  return {
    preparedAt: now,
    stats: { mentorsConnected: 2, pendingRequests: 1, sessionsCompleted: 5, investorMeetings: 1 },
    sessions: [
      { id: "b1", type: "bootcamp", title: "Unit economics and pricing for ConTech", who: "Speaker: Meera Iyer", at: istAt(2, 15, 0, now), status: "Registered", href: startupRoutes.bootCamp },
      { id: "m1", type: "mentoring", title: "Product architecture review", who: "With Rahul Desai", at: istAt(4, 11, 30, now), status: "Confirmed", href: startupRoutes.sessions },
      { id: "b2", type: "bootcamp", title: "Pilot agreements with site partners", who: "Speaker: Kavita Rao", at: istAt(8, 14, 0, now), status: "Registered", href: startupRoutes.bootCamp },
      { id: "m2", type: "mentoring", title: "Pitch deck review", who: "With Neha Joshi", at: istAt(11, 16, 30, now), status: "Confirmed", href: startupRoutes.sessions },
    ],
  };
}

/** Remembers the confirmation (browser only). */
export function demoConfirmAttendance(): void {
  writeStored(ATTENDANCE_CONFIRMED_KEY, true);
}
