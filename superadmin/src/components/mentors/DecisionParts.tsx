"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import type { ActionResult } from "@/lib/backend";
import { checkReason, LIMITS } from "@/lib/mentors/rules";

/**
 * Decision pieces shared by Mentor review and Association detail (client side).
 */

/**
 * The action card. Website: info text left, buttons right, under the page cards.
 * Mobile: the info line above, buttons fixed at the bottom of the screen (main action on top);
 * the spacer keeps the last card clear of the fixed bar.
 */
export function DecisionBar({ info, children, rows }: { info: string; children: ReactNode; rows: number }) {
  return (
    <>
      <p className="lg:hidden mt-5 text-body-sm text-on-surface-variant">{info}</p>
      <div className={`lg:hidden ${rows >= 3 ? "h-48" : "h-32"}`} aria-hidden="true" />
      <div className="fixed lg:static bottom-0 inset-x-0 z-30 bg-surface-card border-t border-border-subtle lg:border lg:rounded-xl p-4 lg:p-6 lg:mt-6 shadow-[0_-4px_12px_rgba(26,28,32,0.08)] lg:shadow-sm flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-2 lg:gap-4">
        <p className="hidden lg:block text-body-sm text-on-surface-variant max-w-md">{info}</p>
        <div className="flex flex-col lg:flex-row gap-2 lg:gap-3" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
          {children}
        </div>
      </div>
    </>
  );
}

/** Red outlined button for "Not approved" / "Reject" (same look as the prototype). */
export const dangerOutline = "w-full lg:w-auto h-12 lg:h-11 border-status-error! text-status-error! hover:bg-error-container!";

/**
 * Pop-up that asks for a required reason the mentor will see (Not approved 17c, Reject request).
 * Max 300 characters. The submit button stays off until a reason is typed; the server checks again.
 * `onSubmit` runs the server action; on success the pop-up closes and the page shows the result.
 */
export function ReasonModal({
  open,
  onClose,
  title,
  submitLabel,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  submitLabel: string;
  onSubmit: (reason: string) => Promise<ActionResult>;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} icon="cancel">
      <ReasonForm onClose={onClose} submitLabel={submitLabel} onSubmit={onSubmit} />
    </Modal>
  );
}

function ReasonForm({ onClose, submitLabel, onSubmit }: { onClose: () => void; submitLabel: string; onSubmit: (reason: string) => Promise<ActionResult> }) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const problem = checkReason(reason);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (problem) return;
    setMessage(null);
    startTransition(async () => {
      const result = await onSubmit(reason.trim());
      if (result.ok) {
        onClose();
        return;
      }
      if (result.fieldErrors?.reason) setServerError(result.fieldErrors.reason);
      else setMessage(result.message);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {message && <Alert className="mb-0">{message}</Alert>}
      <Textarea
        label="Reason (the mentor will see it)"
        rows={3}
        maxLength={LIMITS.reasonMax}
        showCount
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setTouched(true);
          setServerError(null);
        }}
        error={serverError ?? (touched && problem ? problem : undefined)}
      />
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} disabled={!!problem} className="bg-status-error! hover:bg-on-error-container! text-white!">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
