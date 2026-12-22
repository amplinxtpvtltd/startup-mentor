/**
 * Data of the Startup dashboard (Startup PRD S-09) and the functions that fetch it.
 *
 * The dashboard has two views, chosen by the startup's access state:
 *  - review     (SUBMITTED / UNDER_REVIEW / SHORTLISTED): status tracker, next action, notifications
 *  - onboarded  (SELECTED / ONBOARDED): onboarding card, summary numbers, upcoming sessions
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - Load only the view that matches the access state the server holds for the signed-in startup.
 *    (The prototype loads both, because its access state is only known in the browser.)
 *  - getReviewDashboard: `applications` (reference id, status dates) + `selection_rounds` (next round).
 *  - getOnboardedDashboard: counts from `mentor_assignments`, `sessions`, `investor_intros`, and the next
 *    boot camp / mentoring sessions the startup is registered for. RLS limits every query to the startup's own rows.
 *  - confirmPrimaryRoundAttendance: server function that records attendance and audits it.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
// PROTOTYPE ONLY – remove before release: fake data used until Supabase is connected.
import { demoOnboardedDashboard, demoReviewDashboard, demoConfirmAttendance } from "@/demo/startup/dashboardDemo";

/** Data of the "under review" view. All times are milliseconds (UTC). */
export interface ReviewDashboard {
  /** When the server prepared this data. Relative texts ("In 3 days") are worked out from it, so server and browser agree. */
  preparedAt: number;
  refId: string;
  /** When the account was registered. */
  registered: number;
  /** When the application was submitted. */
  submitted: number;
  /** Start of the next selection round (Primary Round). */
  round: number;
  /** True once the startup confirmed it will attend. */
  attendanceConfirmed: boolean;
}

/** One upcoming boot camp or mentoring session. */
export interface DashboardSession {
  id: string;
  type: "bootcamp" | "mentoring";
  title: string;
  /** "Speaker: Meera Iyer" or "With Rahul Desai". */
  who: string;
  at: number;
  status: string;
  /** Page that shows the session. */
  href: string;
}

/** Data of the "onboarded" view. */
export interface OnboardedDashboard {
  /** When the server prepared this data. */
  preparedAt: number;
  stats: {
    mentorsConnected: number;
    /** Session requests still waiting for AmpliNxt. */
    pendingRequests: number;
    sessionsCompleted: number;
    investorMeetings: number;
  };
  sessions: DashboardSession[];
}

export async function getReviewDashboard(): Promise<ReviewDashboard> {
  return demoReviewDashboard(Date.now()); // PROTOTYPE ONLY – remove before release
}

export async function getOnboardedDashboard(): Promise<OnboardedDashboard> {
  return demoOnboardedDashboard(Date.now()); // PROTOTYPE ONLY – remove before release
}

/** Records that the startup will attend the Primary Round. */
export async function confirmPrimaryRoundAttendance(): Promise<void> {
  demoConfirmAttendance(); // PROTOTYPE ONLY – remove before release
}
