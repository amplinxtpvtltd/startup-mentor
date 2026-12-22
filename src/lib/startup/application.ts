/**
 * Application & Selection data (Startup PRD S-10): status history, selection
 * rounds, final decision and the application summary.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getApplication(): reads the startup's `applications` row, its `status_events`
 *    (timeline), `selection_rounds` and `decisions`. The server returns only the
 *    view for the signed-in startup's access state. The demo returns every
 *    variant so the unlock switch can flip the page live.
 *  - confirmAttendance(roundId): RPC that sets `round_attendance.confirmed_at`.
 *    The server rejects it for a round that is not scheduled or not yours.
 *  - The Join link is sent by the server only from 15 minutes before the start;
 *    the browser check below is for the button state only.
 *  - Reference ID and dates come from the server, never from the browser.
 *  - Then delete `@/demo` (search "PROTOTYPE ONLY – remove before release").
 */
import type { StartupAccess } from "@/lib/portal/types";
// PROTOTYPE ONLY – remove before release: fake content until the API exists.
import { buildApplicationDemo, buildDefaultSummary } from "@/demo/startup/applicationDemo";
import { buildStartupDemoDates, type StartupDemoDates } from "@/demo/startup/demoState";

/** The 3 looks of the page. Early access states (submitted, under review, shortlisted) share the first one. */
export type ApplicationStage = "pending" | "selected" | "onboarded";

/** Which look an access state uses. */
export function stageForAccess(access: StartupAccess): ApplicationStage {
  if (access === "SELECTED") return "selected";
  if (access === "ONBOARDED") return "onboarded";
  return "pending";
}

export interface TimelineStep {
  label: string;
  note?: string;
  /** When it happened (ms since 1970). Missing for steps not reached yet. */
  at?: number;
  /** Marks a date the browser may replace with the real submit time saved by the registration wizard (demo only). */
  anchor?: "submitted";
  state: "done" | "current" | "upcoming";
}

export interface SelectionRound {
  id: string;
  name: string;
  /** "scheduled" = date set, "result" = attended and result published, "not-scheduled" = date not shared yet. */
  status: "scheduled" | "result" | "not-scheduled";
  start?: number;
  minutes?: number;
  /** Text of the published result (status "result"). */
  result?: string;
  /** Online meeting link. The server only sends it close to the start time. */
  joinLink?: string;
  /** Storage key of "attendance confirmed". Shared with the dashboard card, so confirming on either page shows on both. */
  confirmKey?: string;
}

export interface Decision {
  result: "selected" | "waitlisted" | "not-selected";
  /** Published at (ms). */
  at: number;
  /** Not selected: earliest date the startup may apply again (ms). */
  reapplyAt?: number;
}

export interface ApplicationView {
  timeline: TimelineStep[];
  rounds: SelectionRound[];
  decision: Decision | null;
}

/** What the startup filled in at registration (shown in the summary box). Every field is optional. */
export interface ApplicationSummary {
  location: string;
  category: string;
  stage: string;
  funding: string;
  /** File names only: the files themselves stay on the server. */
  documents: string[];
}

export interface ApplicationData {
  /** The moment the server built this data (ms). All "in 15 minutes" checks use a fresh clock in the browser. */
  now: number;
  views: Record<ApplicationStage, ApplicationView>;
  /** Demo values used when the registration wizard has not run in this browser. */
  defaultSummary: ApplicationSummary;
}

/** Loads the application page data. `now` is the moment the page is built (the browser gets it back as `data.now`, so both agree on "today"). */
export async function getApplication(now: number = Date.now()): Promise<ApplicationData> {
  // PROTOTYPE ONLY – remove before release
  return { now, views: buildApplicationDemo(now), defaultSummary: buildDefaultSummary() };
}

/** Saves "I will attend" for a round. Production: RPC. The demo saves in the browser (see the component). */
export async function confirmAttendance(roundId: string): Promise<void> {
  void roundId; // PROTOTYPE ONLY – remove before release: the demo screens save the flag in browser storage instead.
}

/**
 * Demo dates (submitted, registered, Primary Round, reference ID).
 * `submittedIso` is the submit time saved by the registration wizard in this browser, when there is one.
 * Production: the server sends these for the signed-in startup.
 */
export function getStartupDates(now: number, submittedIso?: string | null): StartupDemoDates {
  // PROTOTYPE ONLY – remove before release
  return buildStartupDemoDates(now, submittedIso);
}

/** Readable names for the registration answers (same lists as registration step 3). Update both together. */
export const CATEGORY_LABELS: Record<string, string> = {
  "bim-digital-twin": "BIM & Digital Twin",
  "robotics-automation": "Construction Robotics & Automation",
  "materials-sustainability": "Green Materials & Sustainability",
  "supply-chain-prefab": "Supply Chain & Modular Prefab",
  "project-management": "Project Management Software",
  "safety-field": "Jobsite Safety & Field Tech",
};
export const STAGE_LABELS: Record<string, string> = {
  idea: "Idea",
  prototype: "Prototype",
  mvp: "MVP",
  "early-revenue": "Early revenue",
  growth: "Growth",
};
export const FUNDING_LABELS: Record<string, string> = {
  bootstrapped: "Bootstrapped / unfunded",
  "angel-preseed": "Angel & pre-seed",
  "seed-pre-a": "Seed & pre-Series A",
  "series-a": "Series A",
  "series-b-plus": "Series B and later",
  listed: "Listed",
  other: "Other (grants, debt, deals)",
};
