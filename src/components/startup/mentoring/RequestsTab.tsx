"use client";

import { useState } from "react";
import { MovingList } from "@/components/motion/MovingList";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { formatDayDate } from "@/lib/datetime";
import type { MentorSummary, SessionRequest } from "@/lib/startup/mentoring";
import { MentorHead } from "./MentorHead";

/**
 * "Requests" tab: session requests waiting for AmpliNxt's review (PRD §3.1). A pending request can be
 * withdrawn (after a confirmation). A rejected one shows AmpliNxt's reason. Accepted requests leave this
 * list and appear under Upcoming with the date, time and link AmpliNxt set.
 */
export function RequestsTab({ requests, mentors, onWithdraw }: { requests: SessionRequest[]; mentors: MentorSummary[]; onWithdraw: (id: string) => Promise<void> }) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (requests.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-8 text-center">
        <p className="text-title text-text-heading">No pending session requests</p>
        <p className="text-body-md text-text-caption mt-1">Use &quot;Request session&quot; to ask AmpliNxt for a session with one of your mentors.</p>
      </div>
    );
  }

  async function confirmWithdraw() {
    if (!confirming) return;
    setBusy(true);
    try {
      await onWithdraw(confirming);
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  }

  return (
    <>
      <MovingList className="flex flex-col gap-3">
        {requests.map((request) => {
          const rejected = request.status === "rejected";
          return (
            <li key={request.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col lg:flex-row lg:items-start gap-4">
              <div className="flex-1 min-w-0 flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <MentorHead mentor={mentors.find((m) => m.id === request.mentorId)} />
                  {rejected ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-label-sm">Rejected by AmpliNxt</span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-status-warning text-label-sm">Waiting for AmpliNxt review</span>
                  )}
                </div>
                <p className="text-body-md text-on-surface">{request.agenda}</p>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant text-label-sm">
                    <Icon name="send" size={15} />
                    {`Sent ${formatDayDate(request.sentAt)}`}
                  </span>
                </div>
                {rejected && request.reason && (
                  <p className="p-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
                    <Icon name="info" size={18} className="text-text-caption shrink-0" />
                    {`Reason: ${request.reason}`}
                  </p>
                )}
              </div>
              {!rejected && (
                <button type="button" onClick={() => setConfirming(request.id)} className="h-10 px-3 rounded-lg text-label-md text-status-error hover:bg-error-container/50 self-start flex items-center gap-1">
                  <Icon name="undo" size={18} />
                  Withdraw
                </button>
              )}
            </li>
          );
        })}
      </MovingList>

      <Modal open={confirming !== null} onClose={() => setConfirming(null)} title="Withdraw this session request?" icon="undo" size="sm">
        <p className="text-body-md text-text-caption">AmpliNxt will no longer review it. You can send a new request later.</p>
        <div className="mt-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirming(null)}>
            Keep request
          </Button>
          <Button variant="danger" loading={busy} onClick={() => void confirmWithdraw()}>
            Withdraw
          </Button>
        </div>
      </Modal>
    </>
  );
}
