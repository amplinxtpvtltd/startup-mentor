"use client";

import Link from "next/link";
import { daysAgo, startupWithFounder } from "@/lib/applications/display";
import type { ApplicationRow, Page } from "@/lib/applications/types";
import { adminRoutes } from "@/lib/routes";
import { ApplicationStatusBadge } from "./badges";
import { ListEmpty, ListTable, MobileCard, MobileList } from "./ListParts";
import { FULL, ROW_OUTLINE, TD } from "./styles";

/**
 * Applications tab (Screen 11): website table Startup · Domain · Cohort · Submitted · Status ·
 * Action, phone cards. "Review" opens the Application detail page.
 * The rows are one server page already filtered by cohort / status / domain / search.
 */
export function ApplicationsList({ list, now, filtered, onClear }: { list: Page<ApplicationRow>; now: number; filtered: boolean; onClear: () => void }) {
  if (list.rows.length === 0) {
    return filtered ? (
      <ListEmpty
        icon="filter_alt_off"
        title="No applications match these filters."
        action={
          <button type="button" onClick={onClear} className="h-11 px-4 rounded-lg border border-primary-container text-primary-container text-label-md hover:bg-primary-soft">
            Clear filters
          </button>
        }
      />
    ) : (
      <ListEmpty icon="description" title="No applications yet." description="Startup applications appear here once they are submitted." />
    );
  }

  return (
    <>
      <ListTable label="Applications list" headings={["Startup", "Domain", "Cohort", "Submitted", "Status", "Action"]}>
        {list.rows.map((row) => (
          <tr key={row.id} className="animate-up">
            <td className={`${TD} text-label-md text-text-heading`}>{startupWithFounder(row.startupName, row.founderName)}</td>
            <td className={`${TD} text-body-md text-on-surface`}>{row.domain}</td>
            <td className={`${TD} text-body-md text-on-surface-variant tabular-nums`}>{row.cohortName}</td>
            <td className={`${TD} text-body-md text-on-surface-variant tabular-nums`}>{daysAgo(row.submittedAt, now)}</td>
            <td className={TD}>
              <ApplicationStatusBadge status={row.status} />
            </td>
            <td className={`${TD} text-right`}>
              <Link href={adminRoutes.application(row.id)} className={ROW_OUTLINE} aria-label={`Review ${row.startupName}`}>
                Review
              </Link>
            </td>
          </tr>
        ))}
      </ListTable>

      <MobileList label="Applications list">
        {list.rows.map((row) => (
          <MobileCard key={row.id} title={row.startupName}>
            <p className="text-body-sm text-on-surface-variant">{[row.founderName, row.domain].filter(Boolean).join(" · ")}</p>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              {row.cohortName} · {daysAgo(row.submittedAt, now)}
            </p>
            <div>
              <ApplicationStatusBadge status={row.status} />
            </div>
            <Link href={adminRoutes.application(row.id)} className={`${ROW_OUTLINE} ${FULL}`} aria-label={`Review ${row.startupName}`}>
              Review
            </Link>
          </MobileCard>
        ))}
      </MobileList>
    </>
  );
}
