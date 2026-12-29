"use client";

/**
 * Application & Selection screen (Startup PRD S-10).
 *
 * Layout: header (title, status pill, startup + reference ID) · 3 tabs
 * (Track application, Selection rounds, Final decision) · summary box.
 *
 * What changes with the access state (read from the session, never decided here):
 *  - SUBMITTED / UNDER_REVIEW / SHORTLISTED: Primary Round scheduled, decision locked
 *  - WAITLISTED / NOT_SELECTED: the decision with its note or reason
 *  - SELECTED: rounds attended, decision "Selected" with a button to Onboarding
 *  - ONBOARDED: same, with the "onboarding complete" wording
 *
 * Tab in the address: notifications and the Dashboard link here with `#track` or
 * `#rounds` (and `#decision`). The tab is read from that hash; clicking a tab
 * writes it back. Without a hash the "Selection rounds" tab opens (PRD default).
 */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { PageContainer } from "@/components/ui/PageLayout";
import { DocumentsBanner } from "./DocumentsBanner";
import { formatDate } from "@/lib/datetime";
import { useStartupSession } from "@/lib/portal/session-context";
import type { StartupAccess } from "@/lib/portal/types";
import { confirmAttendance, stageForAccess, type ApplicationData, type SelectionRound } from "@/lib/startup/application";
import { replaceUrlHash, useUrlHash } from "@/lib/useUrlHash";
import { ApplicationTabs, type ApplicationTabId } from "./ApplicationTabs";
import { DecisionPanel } from "./DecisionPanel";
import { RoundCard } from "./RoundCard";
import { StatusTimeline } from "./StatusTimeline";
import { SummaryBox } from "./SummaryBox";

type TabId = ApplicationTabId;
const TAB_IDS: readonly TabId[] = ["track", "rounds", "decision"];
const PANEL_ID = "application-panel";

/** Pill next to the title, per access state (colours follow PRD §7.1). */
const BADGES: Record<StartupAccess, { text: string; tone: BadgeTone }> = {
  SUBMITTED: { text: "Submitted", tone: "warning" },
  UNDER_REVIEW: { text: "Under review", tone: "warning" },
  SHORTLISTED: { text: "Shortlisted", tone: "info" },
  WAITLISTED: { text: "Waitlisted", tone: "warning" },
  NOT_SELECTED: { text: "Not selected", tone: "error" },
  SELECTED: { text: "Selected", tone: "info" },
  ONBOARDED: { text: "Onboarded", tone: "success" },
};

/** A round card. "Confirmed" comes from the server (`round.confirmed`); confirming saves on the server, then the page reloads. */
function ConfirmableRound({ round, now }: { round: SelectionRound; now: number }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  async function handleConfirm() {
    setFailed(false);
    try {
      await confirmAttendance(round.id);
      router.refresh(); // load the saved confirmation from the server
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="flex flex-col gap-2">
      <RoundCard round={round} now={now} confirmed={round.confirmed === true} onConfirm={handleConfirm} />
      {failed && (
        <p role="alert" className="text-body-sm text-status-error">
          We could not save your confirmation. Please try again.
        </p>
      )}
    </div>
  );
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

  // Everything below comes from the server.
  const { refId, summary, submittedAt } = data;
  const timeline = view.timeline;

  // Tab from the address hash.
  const hash = useUrlHash();
  const tab: TabId = (TAB_IDS as readonly string[]).includes(hash) ? (hash as TabId) : "rounds";

  const monogram = startupName
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const badge = BADGES[access];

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
              Ref <span className="text-primary select-all">{refId}</span>
            </span>
          </span>
        </div>
      </section>

      {/* Shown only while AmpliNxt waits for documents */}
      {view.documentsNote && <DocumentsBanner note={view.documentsNote} />}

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
        <SummaryBox refId={refId} submittedLabel={formatDate(submittedAt)} summary={summary} />
      </div>
    </PageContainer>
  );
}
