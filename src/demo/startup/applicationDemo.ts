/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake content for Application & Selection (Startup PRD S-10), ported from
 * code/startup/application-selection.html. Dates are relative to today so the
 * screen never looks old. Names are fictional.
 */
import { istAt } from "@/lib/datetime";
import type { ApplicationStage, ApplicationSummary, ApplicationView, SelectionRound, TimelineStep } from "@/lib/startup/application";
import { buildStartupDemoDates } from "./demoState";

/** Storage key shared by the Dashboard "Confirm attendance" card and this page's Primary Round card. */
export const PRIMARY_ROUND_CONFIRMED_KEY = "dashboard.primaryRoundConfirmed";

/** Builds the 3 views of the page: under review, selected, onboarded. */
export function buildApplicationDemo(now: number): Record<ApplicationStage, ApplicationView> {
  const dates = buildStartupDemoDates(now, null);

  // ---- Under review: Primary Round scheduled (same date as the dashboard), Secondary not scheduled yet ----
  const pendingTimeline: TimelineStep[] = [
    { label: "Application submitted", note: "Receipt sent to your email", at: dates.submitted, anchor: "submitted", state: "done" },
    { label: "Under review", note: "AmpliNxt started reviewing your application", at: istAt(0, 9, 0, now), state: "done" },
    { label: "Primary Round scheduled", note: "Please confirm attendance", at: istAt(0, 10, 0, now), state: "current" },
    { label: "Shortlisted", state: "upcoming" },
    { label: "Final decision", state: "upcoming" },
  ];
  const pendingRounds: SelectionRound[] = [
    {
      id: "primary",
      name: "Primary round",
      status: "scheduled",
      start: dates.round,
      minutes: 45,
      joinLink: "https://meet.example.com/aeco-primary-round", // example domain, fictional link
      confirmKey: PRIMARY_ROUND_CONFIRMED_KEY,
    },
    { id: "secondary", name: "Secondary round", status: "not-scheduled" },
  ];

  // ---- Selected / onboarded: both rounds attended, decision published ----
  const doneTimeline = (finalState: "current" | "upcoming"): TimelineStep[] => [
    { label: "Application submitted", at: istAt(-45, 16, 20, now), state: "done" },
    { label: "Under review", at: istAt(-44, 10, 0, now), state: "done" },
    { label: "Primary Round attended", note: "Qualified for the Secondary Round", at: istAt(-40, 11, 0, now), state: "done" },
    { label: "Shortlisted", at: istAt(-38, 17, 0, now), state: "done" },
    { label: "Secondary Round attended", at: istAt(-30, 15, 0, now), state: "done" },
    { label: "Selected", note: "Onboarding opened", at: istAt(-25, 12, 0, now), state: "done" },
    finalState === "current"
      ? { label: "Onboarded", note: "Documents verified — full access unlocked", at: istAt(-3, 11, 0, now), state: "current" }
      : { label: "Onboarded", state: "upcoming" },
  ];
  const attendedRounds: SelectionRound[] = [
    { id: "primary", name: "Primary round", status: "result", start: istAt(-40, 11, 0, now), minutes: 45, result: "Qualified for the Secondary Round" },
    { id: "secondary", name: "Secondary round", status: "result", start: istAt(-30, 15, 0, now), minutes: 60, result: "Result shared in Final decision" },
  ];
  const selected = { result: "selected" as const, at: istAt(-25, 12, 0, now) };

  // SELECTED: the "Selected" step is the current one and "Onboarded" is still ahead.
  const selectedTimeline = doneTimeline("upcoming").map((s) => (s.label === "Selected" ? { ...s, state: "current" as const } : s));

  return {
    pending: { timeline: pendingTimeline, rounds: pendingRounds, decision: null },
    selected: { timeline: selectedTimeline, rounds: attendedRounds, decision: selected },
    onboarded: { timeline: doneTimeline("current"), rounds: attendedRounds, decision: selected },
  };
}

/** Summary shown when the registration wizard has not run in this browser. */
export function buildDefaultSummary(): ApplicationSummary {
  return {
    location: "Pune, Maharashtra",
    category: "BIM & Digital Twin",
    stage: "MVP",
    funding: "Angel & pre-seed",
    documents: ["buildmatrix-pitch-deck.pdf", "buildmatrix-incorporation-certificate.pdf", "buildmatrix-company-pan.pdf"],
  };
}
