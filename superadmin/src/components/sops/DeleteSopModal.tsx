"use client";

/**
 * "Delete SOP?" confirm pop-up (SA-18, PRD §6.8 "Delete and remove file", 16 Dec 2026).
 *
 * Nothing is removed until "Delete" is pressed here. A Published SOP gets an extra amber
 * warning, because startups lose access to it straight away. The server removes the file
 * from storage and writes the audit log.
 */
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { deleteSopAction } from "@/app/(panel)/sops/actions";
import type { Sop } from "@/lib/sops";

/** `sop` = the SOP to delete (pop-up open), or null (closed). */
export function DeleteSopModal({ sop, onClose }: { sop: Sop | null; onClose: () => void }) {
  return (
    <Modal open={sop !== null} onClose={onClose} title="Delete SOP?" icon="delete" size="sm">
      {sop && <DeleteBody sop={sop} onClose={onClose} />}
    </Modal>
  );
}

function DeleteBody({ sop, onClose }: { sop: Sop; onClose: () => void }) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  /** Calls the server; closes with a toast on success, shows the message on failure. */
  function confirmDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deleteSopAction(sop.id);
      if (result.ok) {
        showToast(`"${sop.title}" ${sop.version} was deleted.`);
        onClose();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <div>
      <p className="text-body-md text-on-surface">
        Delete &quot;{sop.title}&quot; {sop.version}? This cannot be undone.
      </p>
      {sop.status === "published" && (
        <p className="text-body-sm text-amber-text bg-amber-bg rounded-lg p-3 mt-3">This SOP is published. Startups will lose access to it straight away.</p>
      )}
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 mt-5">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button onClick={confirmDelete} loading={pending} className="bg-status-error! hover:opacity-90 text-white">
          Delete
        </Button>
      </div>
    </div>
  );
}
