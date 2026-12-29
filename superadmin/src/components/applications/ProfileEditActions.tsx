"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { approveProfileEditAction, rejectProfileEditAction } from "@/app/(panel)/applications/profile-edits/actions";
import { ActionBar, BarButton } from "./ActionBar";
import { ReasonModal } from "./ReasonModal";
import { useServerAction } from "./useServerAction";

/**
 * Action bar of the Profile edit page (prototype `profile-edit-detail.html`, Screens 14a / 14b):
 *   Approve → the startup's profile takes the new values; the startup is notified
 *   Reject  → pop-up with a required reason the startup sees
 * Shown only while the edit is pending and the role may edit. Saved by server actions.
 */
export function ProfileEditActions({ editId, startupName }: { editId: string; startupName: string }) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const approve = useServerAction();

  return (
    <>
      {approve.error && <Alert className="mt-6 mb-0">{approve.error}</Alert>}
      {/* Info line: above the fixed bar on phones (so the bar never covers it), under the bar on the website. */}
      <div className="flex flex-col">
        <p className="order-first lg:order-last mt-4 text-body-sm text-on-surface-variant">The startup is notified of your decision.</p>
        <ActionBar spacerClass="h-36">
          <BarButton variant="reject" className="order-2 lg:order-1" onClick={() => setRejectOpen(true)}>
            Reject
          </BarButton>
          <BarButton
            variant="primary"
            className="order-1 lg:order-2"
            loading={approve.pending}
            onClick={() => approve.run(() => approveProfileEditAction(editId), { success: `Profile edit approved for ${startupName}` })}
          >
            Approve
          </BarButton>
        </ActionBar>
      </div>

      <ReasonModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject profile edit"
        submitLabel="Reject"
        success="Profile edit rejected"
        onSubmit={(reason) => rejectProfileEditAction(editId, reason)}
      />
    </>
  );
}
