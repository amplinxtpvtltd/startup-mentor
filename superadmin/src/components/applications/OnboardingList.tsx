"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { canVerifyOnboarding, onboardingDocsText, startupWithFounder } from "@/lib/applications/display";
import type { OnboardingRow, Page } from "@/lib/applications/types";
import { adminRoutes } from "@/lib/routes";
import { ListEmpty, ListTable, MobileCard, MobileList } from "./ListParts";
import { FULL, ROW_DISABLED, ROW_PRIMARY, TD } from "./styles";

/**
 * Onboarding tab (Screen 15): website table Startup · Cohort · Documents · Status · Action,
 * phone cards. "Verify" opens the Verify documents page once both signed documents are
 * uploaded; before that it is shown switched off; verified rows say "Onboarded".
 * Selected startups appear here automatically (created by the final decision on the server).
 * The "Upload document templates" button (phones) sits above the list; the website has it in
 * the title row.
 */
export function OnboardingList({
  list,
  canEdit,
  searched,
  onOpenTemplates,
}: {
  list: Page<OnboardingRow>;
  canEdit: boolean;
  searched: boolean;
  onOpenTemplates: () => void;
}) {
  /** Verify link, switched-off Verify, or "Onboarded". */
  function actionFor(row: OnboardingRow, full: boolean) {
    if (row.status === "verified") return <span className="text-body-sm text-on-surface-variant">Onboarded</span>;
    const width = full ? FULL : "";
    if (!canVerifyOnboarding(row)) {
      return (
        <button type="button" disabled className={`${ROW_DISABLED} ${width}`} aria-label={`Verify — ${row.startupName} (documents not ready)`}>
          Verify
        </button>
      );
    }
    return (
      <Link href={adminRoutes.verifyDocs(row.id)} className={`${ROW_PRIMARY} ${width}`} aria-label={`Verify documents — ${row.startupName}`}>
        Verify
      </Link>
    );
  }

  return (
    <>
      {/* Phones: full-width templates button (the website has it in the title row). */}
      {canEdit && (
        <button
          type="button"
          onClick={onOpenTemplates}
          className="lg:hidden mt-4 w-full h-11 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md"
        >
          Upload document templates
        </button>
      )}

      {list.rows.length === 0 ? (
        searched ? (
          <ListEmpty icon="search_off" title="No startups match your search." />
        ) : (
          <ListEmpty icon="task" title="No startups in onboarding." description="Selected startups appear here to sign their documents." />
        )
      ) : (
        <>
          <ListTable label="Onboarding list" headings={["Startup", "Cohort", "Documents", "Status", "Action"]}>
            {list.rows.map((row) => (
              <tr key={row.id} className="animate-up">
                <td className={`${TD} text-label-md text-text-heading`}>{startupWithFounder(row.startupName, row.founderName)}</td>
                <td className={`${TD} text-body-sm text-on-surface tabular-nums`}>{row.cohortName}</td>
                <td className={`${TD} text-body-sm text-on-surface-variant`}>{onboardingDocsText(row)}</td>
                <td className={TD}>
                  <StatusBadge kind="document" status={row.status} />
                </td>
                <td className={`${TD} text-right`}>{actionFor(row, false)}</td>
              </tr>
            ))}
          </ListTable>

          <MobileList label="Onboarding list">
            {list.rows.map((row) => (
              <MobileCard key={row.id} title={startupWithFounder(row.startupName, row.founderName)} badge={<StatusBadge kind="document" status={row.status} />}>
                <p className="text-body-sm text-on-surface-variant">
                  {row.cohortName} · {onboardingDocsText(row)}
                </p>
                {actionFor(row, true)}
              </MobileCard>
            ))}
          </MobileList>
        </>
      )}
    </>
  );
}
