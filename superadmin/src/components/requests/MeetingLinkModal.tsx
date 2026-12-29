"use client";

/**
 * "Add meeting link" / "Change meeting link" pop-up, for a request that was accepted
 * without a link ("Link missing", PRD §3) or whose link must change. The Dashboard alert
 * "A session starts within 24 hours with no meeting link" opens the request detail page,
 * so the admin can fix it here.
 *
 * The link is required in this pop-up and must start with https:// (checked here AND in
 * `setMeetingLinkAction`). The change is audited on the server (PRD §9).
 */
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { setMeetingLinkAction } from "@/app/(panel)/requests/actions";
import { GENERIC_ERROR } from "@/lib/backend";
import { LINK_MAX, checkLink } from "./rules";

export function MeetingLinkModal({
  open,
  onClose,
  requestId,
  currentLink,
  forInvestor,
}: {
  open: boolean;
  onClose: () => void;
  requestId: string;
  /** The saved link (null = none yet). */
  currentLink: string | null;
  /** Investor meeting: the investor has no portal, so AmpliNxt sends them the link. */
  forInvestor: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={currentLink ? "Change meeting link" : "Add meeting link"} icon="link">
      <LinkForm requestId={requestId} currentLink={currentLink} forInvestor={forInvestor} onClose={onClose} />
    </Modal>
  );
}

function LinkForm({ requestId, currentLink, forInvestor, onClose }: { requestId: string; currentLink: string | null; forInvestor: boolean; onClose: () => void }) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [link, setLink] = useState(currentLink ?? "");
  // Field error shows after the first submit try (or from the server).
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const checked = checkLink(link);
    if (checked.error) {
      setError(checked.error);
      return;
    }
    setFormError(null);
    startTransition(async () => {
      try {
        const result = await setMeetingLinkAction({ requestId, link });
        if (result.ok) {
          showToast("Meeting link saved");
          onClose();
          return;
        }
        setError(result.fieldErrors?.link ?? null);
        setFormError(result.message);
      } catch {
        // Network failure while calling the server: nothing was saved.
        setFormError(GENERIC_ERROR);
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {formError && (
        <Alert tone="error" className="mb-0">
          {formError}
        </Alert>
      )}
      <TextField
        label="Meeting link"
        type="url"
        inputMode="url"
        required
        maxLength={LINK_MAX}
        placeholder="https://"
        autoComplete="off"
        value={link}
        onChange={(e) => {
          setLink(e.target.value);
          setError(null);
        }}
        error={error ?? undefined}
        hint={
          forInvestor
            ? "The startup gets Join once the link is saved. Send the link to the investor yourself."
            : "Both sides get Join and Add to calendar once the link is saved."
        }
      />
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" loading={isPending}>
          Save link
        </Button>
      </div>
    </form>
  );
}
