"use client";

import Link from "next/link";
import { useState } from "react";
import { ROUND_RESULT_LABEL, startupWithFounder } from "@/lib/applications/display";
import type { Page, Round, RoundKind, RoundRow } from "@/lib/applications/types";
import { formatDateTime } from "@/lib/datetime";
import { adminRoutes } from "@/lib/routes";
import { RoundBadge } from "./badges";
import { ListEmpty, ListTable, MobileCard, MobileList } from "./ListParts";
import { RoundResultModal } from "./RoundResultModal";
import { ScheduleRoundModal, type RoundTarget } from "./ScheduleRoundModal";
import { FULL, ROW_OUTLINE, ROW_PRIMARY, TD } from "./styles";

/**
 * Selection rounds tab (Screen 12): website table Startup · Primary round · Secondary round ·
 * Action, phone cards. One next step per startup, from where it is in the rounds:
 *   no primary round ............ "Schedule primary round"   → pop-up 12a
 *   primary scheduled ........... "Record primary result"    → pop-up 12b
 *   primary qualified, no 2nd ... "Schedule secondary round" → pop-up 12a
 *   secondary scheduled ......... "Record secondary result"  → pop-up 12b
 *   both qualified .............. "Go to Final decision"     (opens that tab)
 *   not qualified ............... "No further rounds" + link to the application (Reject is there)
 * A booked round also has "Edit" (new date, or the meeting link added later).
 * The server sorts the rows (earliest step first) and pages them.
 */

type NextStep =
  | { kind: "schedule" | "result"; round: RoundKind; label: string }
  | { kind: "final"; label: string }
  | { kind: "none"; label: string };

/** Works out the single next step for one startup. */
function nextStep(row: RoundRow): NextStep {
  const p = row.primary;
  const s = row.secondary;
  if (!p) return { kind: "schedule", round: "primary", label: "Schedule primary round" };
  if (p.state === "scheduled") return { kind: "result", round: "primary", label: "Record primary result" };
  if (p.result === "not_qualified") return { kind: "none", label: "No further rounds" };
  if (!s) return { kind: "schedule", round: "secondary", label: "Schedule secondary round" };
  if (s.state === "scheduled") return { kind: "result", round: "secondary", label: "Record secondary result" };
  if (s.result === "not_qualified") return { kind: "none", label: "No further rounds" };
  return { kind: "final", label: "Go to Final decision" };
}

/** True when the primary round was not passed, so the secondary cell shows a dash. */
const secondaryBlocked = (row: RoundRow) => row.primary?.state === "attended" && row.primary.result === "not_qualified";

/** The line under a round badge: date and time, or the result. */
function roundDetail(round: Round): string {
  if (round.state === "scheduled") return `${formatDateTime(round.startsAt)}${round.attendanceConfirmed ? " · attendance confirmed" : ""}`;
  return ROUND_RESULT_LABEL[round.result];
}

export function RoundsList({ list, canEdit, now, searched }: { list: Page<RoundRow>; canEdit: boolean; now: number; searched: boolean }) {
  const [schedule, setSchedule] = useState<RoundTarget | null>(null);
  const [record, setRecord] = useState<RoundTarget | null>(null);

  /** The action button / link / text for one row (`full` = phone card width). */
  function actionFor(row: RoundRow, full: boolean) {
    const step = nextStep(row);
    const width = full ? FULL : "";
    if (step.kind === "none") {
      return (
        <span className={`inline-flex flex-wrap items-center gap-2 ${full ? "" : "justify-end"}`}>
          <span className="text-body-sm text-on-surface-variant">{step.label}</span>
          <Link href={adminRoutes.application(row.applicationId)} className={`${ROW_OUTLINE} ${width}`} aria-label={`Open application — ${row.startupName}`}>
            Open application
          </Link>
        </span>
      );
    }
    if (step.kind === "final") {
      return (
        <Link href={adminRoutes.applications("final-decision")} className={`${ROW_OUTLINE} ${width}`} aria-label={`${step.label} — ${row.startupName}`}>
          {step.label}
        </Link>
      );
    }
    if (!canEdit) return null;
    const target: RoundTarget = { applicationId: row.applicationId, startupName: row.startupName, round: step.round };
    // A round whose result is still open can be changed (the server refuses it once a result is saved).
    const current = row[step.round];
    const booked = current?.state === "scheduled" ? current : undefined;
    return (
      <span className={full ? "flex flex-col gap-1" : "inline-flex flex-wrap justify-end gap-2"}>
        {booked && (
          <button
            type="button"
            onClick={() => setSchedule({ ...target, booked })}
            className={`${ROW_OUTLINE} ${width}`}
            aria-label={`Edit ${step.round} round — ${row.startupName}`}
          >
            Edit
          </button>
        )}
        <button
          type="button"
          onClick={() => (step.kind === "schedule" ? setSchedule(target) : setRecord(target))}
          className={`${step.kind === "schedule" ? ROW_PRIMARY : ROW_OUTLINE} ${width}`}
          aria-label={`${step.label} — ${row.startupName}`}
        >
          {step.label}
        </button>
      </span>
    );
  }

  if (list.rows.length === 0) {
    return searched ? (
      <ListEmpty icon="search_off" title="No startups match your search." />
    ) : (
      <ListEmpty icon="event_upcoming" title="No startups in selection rounds." description="Shortlisted startups for this cohort appear here." />
    );
  }

  return (
    <>
      <ListTable label="Selection rounds list" headings={["Startup", "Primary round", "Secondary round", "Action"]}>
        {list.rows.map((row) => (
          <tr key={row.applicationId} className="animate-up">
            <td className={`${TD} text-label-md text-text-heading`}>{startupWithFounder(row.startupName, row.founderName)}</td>
            <td className={TD}>
              <RoundCell round={row.primary} />
            </td>
            <td className={TD}>{secondaryBlocked(row) ? <span className="text-body-sm text-on-surface-variant">—</span> : <RoundCell round={row.secondary} />}</td>
            <td className={`${TD} text-right`}>{actionFor(row, false)}</td>
          </tr>
        ))}
      </ListTable>

      <MobileList label="Selection rounds list">
        {list.rows.map((row) => (
          <MobileCard key={row.applicationId} title={startupWithFounder(row.startupName, row.founderName)}>
            <RoundLine label="Primary" round={row.primary} />
            <RoundLine label="Secondary" round={row.secondary} blocked={secondaryBlocked(row)} />
            {actionFor(row, true)}
          </MobileCard>
        ))}
      </MobileList>

      <ScheduleRoundModal target={schedule} onClose={() => setSchedule(null)} now={now} />
      <RoundResultModal target={record} onClose={() => setRecord(null)} />
    </>
  );
}

/** Website cell: badge + a line under it. */
function RoundCell({ round }: { round: Round | null }) {
  return (
    <div className="flex flex-col gap-1">
      <RoundBadge round={round} />
      {round && <span className="text-body-sm text-on-surface-variant tabular-nums">{roundDetail(round)}</span>}
    </div>
  );
}

/** Phone line: "Primary: Scheduled · Mon, 28 Dec · 3:00 PM IST". */
function RoundLine({ label, round, blocked = false }: { label: string; round: Round | null; blocked?: boolean }) {
  const text = blocked ? "—" : !round ? "Not scheduled" : `${round.state === "scheduled" ? "Scheduled" : "Attended"} · ${roundDetail(round)}`;
  return (
    <p className="text-body-sm text-on-surface tabular-nums">
      <span className="text-label-md text-on-surface-variant">{label}: </span>
      {text}
    </p>
  );
}
