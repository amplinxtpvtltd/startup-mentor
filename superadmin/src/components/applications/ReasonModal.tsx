"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import type { ActionResult } from "@/lib/backend";
import { TEXT_MAX, reasonError } from "@/lib/applications/rules";
import { ModalFooter, SubmitButton } from "./formParts";
import { useServerAction } from "./useServerAction";

/**
 * A "Reject …" pop-up that asks for a reason the startup will see (Reject application,
 * Reject profile edit). The reason is required (PRD §8): the red button stays off until
 * one is typed, and the error line shows once the box has been touched. The server action
 * checks the reason again.
 *
 * Mounted only while open (Modal), so the box starts empty every time.
 */
export function ReasonModal({
  open,
  onClose,
  title,
  intro,
  label = "Reason (the startup will see it)",
  emptyMessage = "Add a reason.",
  submitLabel,
  success,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  intro?: string;
  label?: string;
  emptyMessage?: string;
  submitLabel: string;
  /** Toast text after the server saved it. */
  success: string;
  /** Calls the server action with the trimmed reason. */
  onSubmit: (reason: string) => Promise<ActionResult>;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={intro}>
      <ReasonForm label={label} emptyMessage={emptyMessage} submitLabel={submitLabel} success={success} onSubmit={onSubmit} onClose={onClose} />
    </Modal>
  );
}

/** The form inside the pop-up (its own component so its state resets on every open). */
function ReasonForm({
  label,
  emptyMessage,
  submitLabel,
  success,
  onSubmit,
  onClose,
}: {
  label: string;
  emptyMessage: string;
  submitLabel: string;
  success: string;
  onSubmit: (reason: string) => Promise<ActionResult>;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const action = useServerAction();
  const problem = reasonError(reason, emptyMessage);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (problem) return;
    action.run(() => onSubmit(reason.trim()), { success, onSuccess: onClose });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {action.error && !action.fieldErrors.reason && <Alert className="mb-0">{action.error}</Alert>}
      <Textarea
        label={label}
        rows={4}
        maxLength={TEXT_MAX}
        showCount
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setTouched(true);
        }}
        error={(touched && problem) || action.fieldErrors.reason}
        autoFocus
      />
      <ModalFooter onCancel={onClose}>
        <SubmitButton danger loading={action.pending} disabled={!!problem}>
          {submitLabel}
        </SubmitButton>
      </ModalFooter>
    </form>
  );
}
