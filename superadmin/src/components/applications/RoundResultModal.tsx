"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { recordRoundResultAction } from "@/app/(panel)/applications/actions";
import { ROUND_NAME } from "@/lib/applications/display";
import { TEXT_MAX } from "@/lib/applications/rules";
import type { RoundResult } from "@/lib/applications/types";
import { ModalFooter, OptionCard, SubmitButton } from "./formParts";
import type { RoundTarget } from "./ScheduleRoundModal";
import { useServerAction } from "./useServerAction";

/**
 * Pop-up 12b "Record Primary / Secondary round result": Qualified / Not qualified + an optional
 * note for the startup. Qualified is chosen first (as in the prototype); the note starts empty.
 * The server action re-checks the values and that the round was scheduled.
 */
export function RoundResultModal({ target, onClose }: { target: RoundTarget | null; onClose: () => void }) {
  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={target ? `Record ${ROUND_NAME[target.round]} round result` : "Record round result"}
      description={target?.startupName}
    >
      {target && <ResultForm target={target} onClose={onClose} />}
    </Modal>
  );
}

function ResultForm({ target, onClose }: { target: RoundTarget; onClose: () => void }) {
  const [result, setResult] = useState<RoundResult>("qualified");
  const [note, setNote] = useState("");
  const action = useServerAction();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    action.run(() => recordRoundResultAction({ applicationId: target.applicationId, round: target.round, result, note: note.trim() }), {
      success: "Result saved",
      onSuccess: onClose,
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {action.error && !action.fieldErrors.note && <Alert className="mb-0">{action.error}</Alert>}
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Round result</legend>
        <OptionCard name="round-result" value="qualified" checked={result === "qualified"} onChange={() => setResult("qualified")}>
          {target.round === "primary" ? "Qualified for the Secondary round" : "Qualified for the Final decision"}
        </OptionCard>
        <OptionCard name="round-result" value="not_qualified" checked={result === "not_qualified"} onChange={() => setResult("not_qualified")}>
          Not qualified
        </OptionCard>
      </fieldset>
      <Textarea
        label="Note for the startup (optional)"
        rows={3}
        maxLength={TEXT_MAX}
        showCount
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={action.fieldErrors.note}
      />
      <ModalFooter onCancel={onClose}>
        <SubmitButton loading={action.pending}>Save result</SubmitButton>
      </ModalFooter>
    </form>
  );
}
