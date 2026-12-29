"use client";

import { useState } from "react";
import { daysAgo, startupWithFounder } from "@/lib/applications/display";
import type { FinalRow, Page } from "@/lib/applications/types";
import { DecisionBadge } from "./badges";
import { FinalDecisionModal, type DecisionTarget } from "./FinalDecisionModal";
import { ListEmpty, ListTable, MobileCard, MobileList } from "./ListParts";
import { FULL, ROW_OUTLINE, ROW_PRIMARY, TD } from "./styles";

/**
 * Final decision tab (Screen 13): website table Startup · Cohort · Rounds · Decision · Action,
 * phone cards. A startup appears once both rounds are qualified; undecided rows come first
 * (sorted on the server). "Decide" opens pop-up 13a; decided rows show "Notified N days ago".
 * Waitlisted is the one decision that can still change (a place opened up, or not).
 */
export function FinalList({ list, canEdit, now, filtered }: { list: Page<FinalRow>; canEdit: boolean; now: number; filtered: boolean }) {
  const [target, setTarget] = useState<DecisionTarget | null>(null);

  /** "Decide" button (when undecided and allowed) or the "Notified …" line. */
  function actionFor(row: FinalRow, full: boolean) {
    if (row.decision) {
      const notified = <span className="text-body-sm text-on-surface-variant tabular-nums">Notified {daysAgo(row.decision.decidedAt, now, "today")}</span>;
      if (row.decision.value !== "waitlisted" || !canEdit) return notified;
      return (
        <span className={full ? "flex flex-col gap-1" : "inline-flex flex-wrap items-center justify-end gap-2"}>
          {notified}
          <button
            type="button"
            onClick={() => setTarget({ applicationId: row.applicationId, startupName: row.startupName, cohortName: row.cohortName, waitlisted: true })}
            className={`${ROW_OUTLINE} ${full ? FULL : ""}`}
            aria-label={`Change decision — ${row.startupName}`}
          >
            Change decision
          </button>
        </span>
      );
    }
    if (!canEdit) return null;
    return (
      <button
        type="button"
        onClick={() => setTarget({ applicationId: row.applicationId, startupName: row.startupName, cohortName: row.cohortName })}
        className={`${ROW_PRIMARY} ${full ? FULL : ""}`}
        aria-label={`Decide ${row.startupName}`}
      >
        Decide
      </button>
    );
  }

  if (list.rows.length === 0) {
    return filtered ? (
      <ListEmpty icon="filter_alt_off" title="No startups match these filters." />
    ) : (
      <ListEmpty icon="how_to_vote" title="No startups ready for a final decision." description="Startups that qualify in both rounds appear here." />
    );
  }

  return (
    <>
      <ListTable label="Final decision list" headings={["Startup", "Cohort", "Rounds", "Decision", "Action"]}>
        {list.rows.map((row) => (
          <tr key={row.applicationId} className="animate-up">
            <td className={`${TD} text-label-md text-text-heading`}>{startupWithFounder(row.startupName, row.founderName)}</td>
            <td className={`${TD} text-body-sm text-on-surface tabular-nums`}>{row.cohortName}</td>
            <td className={`${TD} text-body-sm text-on-surface-variant`}>Both rounds attended</td>
            <td className={TD}>
              <DecisionBadge decision={row.decision?.value ?? null} />
            </td>
            <td className={`${TD} text-right`}>{actionFor(row, false)}</td>
          </tr>
        ))}
      </ListTable>

      <MobileList label="Final decision list">
        {list.rows.map((row) => (
          <MobileCard key={row.applicationId} title={startupWithFounder(row.startupName, row.founderName)} badge={<DecisionBadge decision={row.decision?.value ?? null} />}>
            <p className="text-body-sm text-on-surface-variant tabular-nums">{row.cohortName} · Both rounds attended</p>
            {actionFor(row, true)}
          </MobileCard>
        ))}
      </MobileList>

      <FinalDecisionModal target={target} onClose={() => setTarget(null)} now={now} />
    </>
  );
}
