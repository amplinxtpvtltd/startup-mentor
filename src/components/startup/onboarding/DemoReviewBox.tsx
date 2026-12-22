"use client";

/**
 * PROTOTYPE ONLY – remove before release
 *
 * The dashed amber box under "AmpliNxt verification" while the documents are
 * pending. It lets a reviewer play AmpliNxt's part (approve or reject) to see
 * both outcomes. In production an admin does this in the Superadmin panel, and
 * this component does not exist.
 */
import { demoApprove, demoReject } from "@/demo/startup/onboardingDemo";

export function DemoReviewBox() {
  return (
    <div className="mt-3 p-3 rounded-lg border border-dashed border-status-warning bg-warning-container/40">
      <p className="text-label-sm uppercase tracking-wider text-status-warning">Prototype only</p>
      <p className="text-body-sm text-on-surface-variant mt-1">Play AmpliNxt&apos;s review to see each outcome.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={demoApprove} className="h-9 px-3 rounded-lg bg-surface-card border border-status-warning text-status-warning text-label-md hover:bg-warning-container">
          Approve
        </button>
        <button type="button" onClick={demoReject} className="h-9 px-3 rounded-lg bg-surface-card border border-status-warning text-status-warning text-label-md hover:bg-warning-container">
          Reject
        </button>
      </div>
    </div>
  );
}
