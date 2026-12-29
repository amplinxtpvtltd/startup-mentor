/**
 * Application & Selection data (Startup PRD S-10): status history, selection
 * rounds, final decision and the application summary.
 *
 * This file is safe for the browser: types, labels and the actions a button calls.
 * The page data is loaded on the server in `application.data.ts`.
 * The Join link reaches the browser only from 15 minutes before the start (database view).
 */
import type { StartupAccess } from "@/lib/portal/types";
import { createClient } from "@/lib/supabase/client";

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
  /** True once the startup confirmed it will attend (status "scheduled"). Comes from the server. */
  confirmed?: boolean;
}

export interface Decision {
  result: "selected" | "waitlisted" | "not-selected";
  /** Published at (ms). */
  at: number;
  /** Not selected: earliest date the startup may apply again (ms). */
  reapplyAt?: number;
  /** What AmpliNxt wrote: the reason (not selected) or a note (selected, waitlisted). */
  reason?: string;
}

export interface ApplicationView {
  timeline: TimelineStep[];
  /** What AmpliNxt still needs ("Please upload: GST certificate."). Set only while documents are requested. */
  documentsNote?: string;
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
  /** Reference ID of the application, issued by the server. */
  refId: string;
  /** When the application was submitted (ms). */
  submittedAt: number;
  /** The moment the server built this data (ms). All "in 15 minutes" checks use a fresh clock in the browser. */
  now: number;
  views: Record<ApplicationStage, ApplicationView>;
  /** The registration answers shown in the summary box. */
  summary: ApplicationSummary;
}

/** Saves "I will attend" for a round. The database refuses a round that is not this startup's or already started. */
export async function confirmAttendance(roundId: string): Promise<void> {
  const { error } = await createClient().rpc("confirm_round_attendance", { p_round_id: roundId });
  if (error) throw error;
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
