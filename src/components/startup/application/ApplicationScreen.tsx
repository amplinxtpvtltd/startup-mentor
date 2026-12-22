"use client";

/**
 * Application & Selection screen (Startup PRD S-10).
 *
 * Layout: header (title, status pill, startup + reference ID) · 3 tabs
 * (Track application, Selection rounds, Final decision) · summary box.
 *
 * What changes with the access state (read from the session, never decided here):
 *  - SUBMITTED / UNDER_REVIEW / SHORTLISTED: Primary Round scheduled, decision locked
 *  - SELECTED: rounds attended, decision "Selected" with a button to Onboarding
 *  - ONBOARDED: same, with the "onboarding complete" wording
 *
 * Tab in the address: notifications and the Dashboard link here with `#track` or
 * `#rounds` (and `#decision`). The tab is read from that hash; clicking a tab
 * writes it back. Without a hash the "Selection rounds" tab opens (PRD default).
 */
import { useEffect, useMemo, useState } from "react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { PageContainer } from "@/components/ui/PageLayout";
import { formatDate } from "@/lib/datetime";
import { useStartupSession } from "@/lib/portal/session-context";
import { CATEGORY_LABELS, FUNDING_LABELS, STAGE_LABELS, confirmAttendance, getStartupDates, stageForAccess, type ApplicationData, type ApplicationStage, type ApplicationSummary, type SelectionRound } from "@/lib/startup/application";
import { writeStored } from "@/lib/storage";
import { useStoredValue } from "@/lib/useStoredValue";
import { replaceUrlHash, useUrlHash } from "@/lib/useUrlHash";
// PROTOTYPE ONLY – remove before release: keys the registration wizard saves its demo draft under.
import { SUBMITTED_AT_KEY } from "@/demo/startup/demoState";
import { ApplicationTabs, type ApplicationTabId } from "./ApplicationTabs";
import { DecisionPanel } from "./DecisionPanel";
import { RoundCard } from "./RoundCard";
import { StatusTimeline } from "./StatusTimeline";
import { SummaryBox } from "./SummaryBox";

type TabId = ApplicationTabId;
const TAB_IDS: readonly TabId[] = ["track", "rounds", "decision"];
const PANEL_ID = "application-panel";

/** Pill next to the title, per look of the page (colours follow PRD §7.1). */
const BADGES: Record<ApplicationStage, { text: string; tone: BadgeTone }> = {
  pending: { text: "Under review", tone: "warning" },
  selected: { text: "Selected", tone: "info" },
  onboarded: { text: "Onboarded", tone: "success" },
};

/** Wizard drafts saved in this browser (demo). Shapes are checked below because they come from storage. */
type Draft = Record<string, unknown> | null;
const text = (value: unknown): string => (typeof value === "string" ? value.trim().slice(0, 120) : "");
const fileName = (value: unknown): string =>
  typeof value === "object" && value !== null && "name" in value ? text((value as { name: unknown }).name) : "";

/** Summary values: the registration answers when this browser has them, otherwise the demo defaults. */
function buildSummary(defaults: ApplicationSummary, step1: Draft, step3: Draft, step5: Draft): ApplicationSummary {
  if (!step1 && !step3 && !step5) return defaults;
  return {
    location: [text(step1?.hqCity), text(step1?.hqState)].filter(Boolean).join(", "),
    category: CATEGORY_LABELS[text(step3?.category)] ?? "",
    stage: STAGE_LABELS[text(step3?.stage)] ?? "",
    funding: FUNDING_LABELS[text(step3?.funding)] ?? "",
    documents: ["pitch", "coi", "pan", "gst", "dpiit"].map((key) => fileName(step5?.[key])).filter(Boolean),
  };
}

/** A round card with its own "confirmed" flag read from storage (shared with the Dashboard card). */
function ConfirmableRound({ round, now }: { round: SelectionRound; now: number }) {
  const confirmed = useStoredValue<boolean>(round.confirmKey ?? "none", false);
  function handleConfirm() {
    if (!round.confirmKey) return;
    writeStored(round.confirmKey, true); // PROTOTYPE ONLY – remove before release: production saves through confirmAttendance()
    void confirmAttendance(round.id);
  }
  return <RoundCard round={round} now={now} confirmed={confirmed === true} onConfirm={handleConfirm} />;
}

export function ApplicationScreen({ data }: { data: ApplicationData }) {
  const { user, access } = useStartupSession();
  const stage = stageForAccess(access);
  const view = data.views[stage];
  const startupName = user.startupName ?? "Your startup";

  // Current time for the Join button. Refreshed every 30 s so Join switches on without a reload.
  const [now, setNow] = useState(data.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // Demo values saved by the registration wizard in this browser (read after mount, see useStoredValue).
  const submittedIso = useStoredValue<string | null>(SUBMITTED_AT_KEY, null);
  const step1 = useStoredValue<Draft>("registration.step1", null);
  const step3 = useStoredValue<Draft>("registration.step3", null);
  const step5 = useStoredValue<Draft>("registration.step5", null);

  const dates = useMemo(() => getStartupDates(data.now, submittedIso), [data.now, submittedIso]);
  const summary = useMemo(() => buildSummary(data.defaultSummary, step1, step3, step5), [data.defaultSummary, step1, step3, step5]);

  // Timeline: the "submitted" step shows the real submit time when the wizard saved one.
  const timeline = useMemo(() => view.timeline.map((step) => (step.anchor === "submitted" ? { ...step, at: dates.submitted } : step)), [view.timeline, dates.submitted]);
  const submittedAt = timeline[0]?.at ?? dates.submitted;

  // Tab from the address hash.
  const hash = useUrlHash();
  const tab: TabId = (TAB_IDS as readonly string[]).includes(hash) ? (hash as TabId) : "rounds";

  const monogram = startupName
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const badge = BADGES[stage];

  return (
    <PageContainer width="xl" className="flex flex-col gap-5 sm:gap-6">
      {/* 1. Header: title, status, startup + reference ID */}
      <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Application &amp; Selection</h1>
            <Badge tone={badge.tone} dot className="px-2.5">
              {badge.text}
            </Badge>
          </div>
          <p className="text-body-md text-text-caption mt-1">Track your application, selection rounds and final decision.</p>
        </div>
        <div className="flex items-center gap-3 p-2.5 pr-4 bg-surface-card border border-border-subtle rounded-xl self-start md:self-auto">
          <span aria-hidden="true" className="w-10 h-10 rounded-lg bg-primary-container text-on-primary text-title flex items-center justify-center shrink-0">
            {monogram}
          </span>
          <span className="min-w-0">
            <span className="block text-label-md text-text-heading truncate">{startupName}</span>
            <span className="block text-body-sm text-text-caption">
              Ref <span className="text-primary select-all">{dates.refId}</span>
            </span>
          </span>
        </div>
      </section>

      {/* 2. Tabs */}
      <ApplicationTabs
        value={tab}
        onChange={replaceUrlHash}
        panelId={PANEL_ID}
        roundsDone={view.rounds.filter((round) => round.status === "result").length}
        roundsTotal={view.rounds.length}
        decisionLocked={!view.decision}
      />

      {/* 3. Panel (left) + summary (right on desktop, below on phones) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        <div id={PANEL_ID} role="tabpanel" tabIndex={0} className="lg:col-span-8 min-w-0">
          {tab === "track" && (
            <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-6">
              <h2 className="text-title sm:text-headline-sm text-text-heading mb-5">Status history</h2>
              <StatusTimeline steps={timeline} />
            </section>
          )}
          {tab === "rounds" && (
            <div className="flex flex-col gap-4">
              {view.rounds.map((round) => (
                <ConfirmableRound key={round.id} round={round} now={now} />
              ))}
            </div>
          )}
          {tab === "decision" && <DecisionPanel decision={view.decision} startupName={startupName} onboarded={stage === "onboarded"} />}
        </div>
        <SummaryBox refId={dates.refId} submittedLabel={formatDate(submittedAt)} summary={summary} />
      </div>
    </PageContainer>
  );
}
