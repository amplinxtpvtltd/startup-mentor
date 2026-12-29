"use client";

import { useState, useTransition } from "react";
import { reissueCredentialAction } from "@/app/(panel)/mentors/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { InviteRow, IssuedCredential } from "@/lib/mentors/model";
import { CredentialsBox } from "./CredentialsBox";

type AddedMentor = Extract<InviteRow, { kind: "admin_added" }>;

/**
 * "Reset password" / "Resend link" pop-up for a mentor the Super Admin added.
 *
 * Step 1 asks first, because a new secret makes the old one stop working at once.
 * Step 2 shows the new sign-in details once (CredentialsBox). Closing the pop-up throws
 * them away: the parent unmounts this component, so no state survives.
 */
export function ResetCredentialModal({ mentor, onClose }: { mentor: AddedMentor; onClose: () => void }) {
  const [credential, setCredential] = useState<IssuedCredential | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isLink = mentor.method === "link";
  const title = isLink ? "Resend link" : "Reset password";

  /** Asks the server for a new secret (audit-logged there). */
  function reissue() {
    setError(null);
    startTransition(async () => {
      const result = await reissueCredentialAction(mentor.mentorId);
      if (result.ok) setCredential(result.data);
      else setError(result.message);
    });
  }

  return (
    <Modal open onClose={onClose} title={title} icon={isLink ? "link" : "key"} dismissible={!pending}>
      {credential ? (
        <div className="flex flex-col gap-4">
          <p className="text-body-md text-on-surface">
            {isLink
              ? `A new set-password link is ready for ${credential.mentorName}. The old link stops working.`
              : `A new temporary password is ready for ${credential.mentorName}. The old password stops working.`}
          </p>
          <CredentialsBox
            credential={credential}
            leaveNote="Close this window and it cannot be shown again."
            done={
              <Button className="h-12 sm:h-11" onClick={onClose}>
                Done
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-body-md text-on-surface">
            {isLink
              ? `Make a new set-password link for ${mentor.name}? The old link stops working.`
              : `Make a new temporary password for ${mentor.name}? The old password stops working.`}
          </p>
          {error && <Alert className="mb-0">{error}</Alert>}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
            <Button variant="secondary" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={reissue} loading={pending}>
              {title}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
