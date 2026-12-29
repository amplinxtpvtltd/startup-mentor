"use client";

import { useState, useTransition } from "react";
import { approveAssociationAction, rejectAssociationAction } from "@/app/(panel)/mentors/association/[id]/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { DecisionBar, ReasonModal, dangerOutline } from "./DecisionParts";

/**
 * Approve / Reject of a pending association request (only rendered while pending and for roles
 * that may edit). Reject opens a pop-up with a required reason.
 * `blocked` = a Close request while the mentor still has open startups: Approve stays off
 * (the server refuses it too).
 */
export function AssociationActions({ requestId, mentorName, blocked }: { requestId: string; mentorName: string; blocked: boolean }) {
  const { showToast } = useToast();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approving, startApprove] = useTransition();

  function approve() {
    setError(null);
    startApprove(async () => {
      const result = await approveAssociationAction(requestId);
      if (result.ok) showToast(`Request approved. ${mentorName} was notified.`);
      else setError(result.message);
    });
  }

  return (
    <>
      {error && <Alert className="mt-5 mb-0">{error}</Alert>}
      <DecisionBar rows={2} info="Approving updates the mentor's status and notifies the mentor.">
        <Button variant="secondary" className={`order-2 lg:order-1 ${dangerOutline}`} onClick={() => setRejectOpen(true)} disabled={approving}>
          Reject
        </Button>
        <Button className="order-1 lg:order-2 w-full lg:w-auto h-12 lg:h-11" onClick={approve} loading={approving} disabled={blocked}>
          Approve
        </Button>
      </DecisionBar>
      <ReasonModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject request"
        submitLabel="Reject"
        onSubmit={async (reason) => {
          const result = await rejectAssociationAction(requestId, reason);
          if (result.ok) showToast("Request rejected.");
          return result;
        }}
      />
    </>
  );
}
