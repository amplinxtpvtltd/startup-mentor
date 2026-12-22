import { Icon } from "@/components/ui/Icon";
import type { ApplicationSummary } from "@/lib/startup/application";

/**
 * Application summary (right column on desktop, below the tabs on phones).
 * Shows the reference ID, the submit date and the answers from registration,
 * plus the NAMES of the submitted documents (the files stay on the server).
 * Rows with no value are skipped. All values are rendered as text.
 */
export function SummaryBox({ refId, submittedLabel, summary }: { refId: string; submittedLabel: string; summary: ApplicationSummary }) {
  const rows: Array<[string, string]> = [
    ["Reference ID", refId],
    ["Submitted on", submittedLabel],
    ["Location", summary.location],
    ["Category", summary.category],
    ["Stage", summary.stage],
    ["Funding stage", summary.funding],
  ];
  return (
    <aside className="lg:col-span-4 lg:sticky lg:top-20 bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-5" aria-labelledby="summary-h">
      <h2 id="summary-h" className="text-title text-text-heading mb-3">
        Application summary
      </h2>
      <dl className="flex flex-col divide-y divide-border-subtle">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-body-sm text-text-caption shrink-0">{label}</dt>
              <dd className="text-label-md text-text-heading text-right min-w-0 break-words">{value}</dd>
            </div>
          ))}
      </dl>
      {summary.documents.length > 0 && (
        <>
          <h3 className="text-label-sm uppercase tracking-wider text-text-caption mt-4 mb-2">Submitted documents</h3>
          <ul className="flex flex-col gap-1.5">
            {summary.documents.map((name) => (
              <li key={name} className="flex items-center gap-2 text-body-sm text-on-surface min-w-0">
                <Icon name="description" size={16} className="text-secondary shrink-0" />
                <span className="truncate flex-1">{name}</span>
                <Icon name="check_circle" size={16} filled className="text-status-success shrink-0" />
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  );
}
