"use client";

/**
 * Pop-up 9 "Reject request" / "Not this time" for offers (SA-04; prototype
 * `request-detail.html`, Screens 9, 9a).
 *
 * Reason drop-down (list depends on the request kind) + Note (max 500 characters).
 * Rules (PRD SA-04, §8), checked here AND again in `rejectRequestAction`:
 *  - a reason is required;
 *  - 9a: reason "Other" needs a note.
 * The sender sees the reason. When the mentor is full, "Mentor at capacity" is preselected.
 */
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { rejectRequestAction } from "@/app/(panel)/requests/actions";
import { GENERIC_ERROR } from "@/lib/backend";
import type { RequestKind } from "@/lib/requests";
import { MENTOR_FULL_REASON, NOTE_MAX, OTHER_REASON, REJECT_REASONS, checkReject, type RejectErrors } from "./rules";

export interface RejectCopy {
  /** "Reject request" or "Not this time" (also the submit label). */
  title: string;
  /** "BuildTech Robotics → Anil Mehta" */
  subtitle: string;
  /** Toast after saving. */
  doneToast: string;
}

export function RejectModal({
  open,
  onClose,
  requestId,
  kind,
  copy,
  mentorFull,
}: {
  open: boolean;
  onClose: () => void;
  requestId: string;
  kind: RequestKind;
  copy: RejectCopy;
  /** Preselect "Mentor at capacity" when the mentor has no places left. */
  mentorFull: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={copy.title} description={copy.subtitle}>
      {/* Mounted only while open, so the form starts fresh every time. */}
      <RejectForm requestId={requestId} kind={kind} copy={copy} mentorFull={mentorFull} onClose={onClose} />
    </Modal>
  );
}

function RejectForm({
  requestId,
  kind,
  copy,
  mentorFull,
  onClose,
}: {
  requestId: string;
  kind: RequestKind;
  copy: RejectCopy;
  mentorFull: boolean;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const reasons = REJECT_REASONS[kind];
  const [reason, setReason] = useState(mentorFull && reasons.includes(MENTOR_FULL_REASON) ? MENTOR_FULL_REASON : "");
  const [note, setNote] = useState("");
  const [serverErrors, setServerErrors] = useState<RejectErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Live check: the "Other needs a note" error shows as soon as Other is chosen (prototype 9a).
  const live = checkReject(kind, reason, note);
  const noteError = (reason === OTHER_REASON || note.length > NOTE_MAX ? live.note : undefined) ?? serverErrors.note;
  const canSubmit = Object.keys(live).length === 0;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setFormError(null);
    startTransition(async () => {
      try {
        const result = await rejectRequestAction({ requestId, reason, note });
        if (result.ok) {
          showToast(copy.doneToast);
          onClose();
          return;
        }
        setServerErrors((result.fieldErrors ?? {}) as RejectErrors);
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
      <Select
        label="Reason"
        placeholder="Select a reason"
        options={reasons.map((r) => ({ value: r, label: r }))}
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setServerErrors({});
        }}
        error={serverErrors.reason}
      />
      <Textarea
        label="Note"
        rows={3}
        maxLength={NOTE_MAX}
        showCount
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          setServerErrors((s) => ({ ...s, note: undefined }));
        }}
        error={noteError}
        hint="The sender will see this reason."
      />
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={isPending}>
          Cancel
        </Button>
        <button
          type="submit"
          disabled={!canSubmit || isPending}
          aria-busy={isPending}
          className="h-11 px-6 rounded-lg bg-status-error hover:bg-on-error-container text-white text-label-md inline-flex items-center justify-center gap-2 disabled:bg-disabled-bg disabled:text-disabled-text disabled:cursor-not-allowed"
        >
          {isPending && <Icon name="progress_activity" size={18} className="animate-spin" />}
          {copy.title}
        </button>
      </div>
    </form>
  );
}
