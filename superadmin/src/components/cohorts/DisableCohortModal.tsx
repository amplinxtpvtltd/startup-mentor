"use client";

/**
 * Pop-up 10c "Disable cohort?" (prototype `cohorts.html`; PRD §6.2).
 * Disabling hides the cohort from the startup's Choose cohort page and clears its default
 * tag (a disabled cohort can't be the default). Applications already in it continue
 * (PRD open question 7, assumed yes). The server action and database do the change.
 */
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { setCohortStatusAction } from "@/app/(panel)/cohorts/actions";
import { GENERIC_ERROR } from "@/lib/backend";
import type { Cohort } from "@/lib/cohorts";

export function DisableCohortModal({ cohort, onClose }: { cohort: Cohort | null; onClose: () => void }) {
  return (
    <Modal open={cohort !== null} onClose={onClose} title="Disable cohort?" size="md">
      {cohort && <DisableBody cohort={cohort} onClose={onClose} />}
    </Modal>
  );
}

function DisableBody({ cohort, onClose }: { cohort: Cohort; onClose: () => void }) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await setCohortStatusAction({ id: cohort.id, status: "disabled" });
        if (result.ok) {
          showToast("Cohort disabled");
          onClose();
        } else setError(result.message);
      } catch {
        // Network failure while calling the server: nothing was saved.
        setError(GENERIC_ERROR);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <Alert tone="error" className="mb-0">
          {error}
        </Alert>
      )}
      <p className="text-body-md text-on-surface-variant">
        Disable {cohort.name}? It will no longer appear on the startup&apos;s Choose cohort page, so no new applications can be added. Applications
        already in it continue.
        {cohort.isDefault && " It will also stop being the default cohort."}
      </p>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={isPending}>
          Cancel
        </Button>
        <button
          type="button"
          onClick={confirm}
          disabled={isPending}
          aria-busy={isPending}
          className="h-11 px-6 rounded-lg bg-status-error hover:bg-on-error-container text-white text-label-md inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isPending && <Icon name="progress_activity" size={18} className="animate-spin" />}
          Disable cohort
        </button>
      </div>
    </div>
  );
}
