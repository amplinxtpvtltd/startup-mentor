"use client";

import { Icon } from "@/components/ui/Icon";
import { formatDayMonth } from "@/lib/datetime";
import { approveAllPending, rejectAllPending, type PendingChange } from "@/lib/startup/profile";

/**
 * The amber box at the top of Profile edit (Startup PRD S-17, screen 31): the key edits that are
 * waiting for AmpliNxt's approval. One row per change ("Category: A → B", when it was sent) with a
 * "Cancel request" button. The profile keeps the current values until AmpliNxt approves.
 *
 * `onCancel` removes one request, `onDecided` runs after the demo review buttons (approve / reject).
 */
export function EditPendingBanner({
  pending,
  onCancel,
  onDecided,
}: {
  pending: PendingChange[];
  onCancel: (key: string) => void;
  onDecided: (message: string) => void;
}) {
  if (pending.length === 0) return null;
  return (
    <section role="status" aria-labelledby="pending-h" className="rounded-xl bg-warning-container/60 border border-status-warning/30 p-4">
      <div className="flex items-start gap-3">
        <Icon name="pending_actions" size={24} className="text-status-warning shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 id="pending-h" className="text-label-md text-text-heading">
            {pending.length} {pending.length === 1 ? "change" : "changes"} waiting for AmpliNxt approval
          </h2>
          <ul className="mt-2 flex flex-col gap-2">
            {pending.map((change) => (
              <li key={change.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-surface-card/70">
                <p className="text-body-md text-on-surface">
                  <strong className="text-text-heading">{change.field}: </strong>
                  {change.from} → <strong className="text-text-heading">{change.to}</strong>
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-body-sm text-text-caption">Sent {formatDayMonth(change.at)}</span>
                  <button type="button" onClick={() => onCancel(change.key)} className="h-8 px-2.5 rounded-lg text-label-md text-status-error hover:bg-error-container/50">
                    Cancel request
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-body-sm text-text-caption mt-2">Your profile keeps the current values until AmpliNxt approves. You&apos;ll get a notification.</p>
          {/* PROTOTYPE ONLY – remove before release: lets reviewers play AmpliNxt's decision. */}
          <div className="mt-3 p-3 rounded-lg border border-dashed border-status-warning bg-surface-card/60">
            <p className="text-label-sm uppercase tracking-wider text-status-warning">Prototype only</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  approveAllPending();
                  onDecided("AmpliNxt approved the changes. Your profile is updated.");
                }}
                className="h-9 px-3 rounded-lg bg-surface-card border border-status-warning text-status-warning text-label-md hover:bg-warning-container"
              >
                Approve all
              </button>
              <button
                type="button"
                onClick={() => {
                  rejectAllPending();
                  onDecided("AmpliNxt rejected the changes. Your profile is unchanged.");
                }}
                className="h-9 px-3 rounded-lg bg-surface-card border border-status-warning text-status-warning text-label-md hover:bg-warning-container"
              >
                Reject all
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
