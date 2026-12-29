"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { Textarea } from "@/components/ui/Textarea";
import { decideApplicationAction } from "@/app/(panel)/applications/actions";
import { decisionLabel } from "@/lib/applications/display";
import { TEXT_MAX, decisionNoteError, reapplyDateError, reasonError, toIstDateInput } from "@/lib/applications/rules";
import { FINAL_DECISIONS, type FinalDecision } from "@/lib/applications/types";
import { DAY, currentTime } from "@/lib/datetime";
import { ModalFooter, OptionCard, SubmitButton } from "./formParts";
import { useServerAction } from "./useServerAction";

/** Which startup the pop-up decides (null = closed). */
export interface DecisionTarget {
  applicationId: string;
  startupName: string;
  cohortName: string;
  /** True for a startup on the waitlist: only Selected and Not selected are offered. */
  waitlisted?: boolean;
}

/**
 * Pop-up 13a / 13b "Final decision": Selected · Waitlisted · Not selected + note.
 * Not selected (13b) also asks "Can re-apply from" (a future date) and the note becomes a
 * required reason; the button stays off until both are valid (PRD §6.3, §8). The startup is
 * notified on the portal and by email; Selected opens Onboarding. The server checks it all again.
 */
export function FinalDecisionModal({ target, onClose, now }: { target: DecisionTarget | null; onClose: () => void; now: number }) {
  return (
    <Modal open={target !== null} onClose={onClose} title="Final decision" description={target ? `${target.startupName} · ${target.cohortName}` : undefined}>
      {target && <DecisionForm target={target} onClose={onClose} now={now} />}
    </Modal>
  );
}

function DecisionForm({ target, onClose, now }: { target: DecisionTarget; onClose: () => void; now: number }) {
  const [decision, setDecision] = useState<FinalDecision>("selected");
  const [note, setNote] = useState("");
  const [reapply, setReapply] = useState("");
  // The date check needs the current time, so it is worked out in the change handler.
  const [dateError, setDateError] = useState<string | null>(() => reapplyDateError("", now));
  const action = useServerAction();

  const notSelected = decision === "not_selected";
  const noteProblem = notSelected ? reasonError(note, "Add a reason for Not selected.") : decisionNoteError(note);
  const blocked = !!noteProblem || (notSelected && !!dateError);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (notSelected) {
      const fresh = reapplyDateError(reapply, currentTime());
      setDateError(fresh);
      if (fresh) return;
    }
    if (noteProblem) return;
    action.run(
      () => decideApplicationAction({ applicationId: target.applicationId, decision, note: note.trim(), reapplyDate: notSelected ? reapply : null }),
      { success: `Decision saved: ${decisionLabel(decision)}`, onSuccess: onClose },
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {action.error && !action.fieldErrors.note && !action.fieldErrors.reapplyDate && <Alert className="mb-0">{action.error}</Alert>}
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Final decision</legend>
        {FINAL_DECISIONS.filter((value) => !(target.waitlisted && value === "waitlisted")).map((value) => (
          <OptionCard key={value} name="final-decision" value={value} checked={decision === value} onChange={() => setDecision(value)}>
            {decisionLabel(value)}
          </OptionCard>
        ))}
      </fieldset>

      {/* 13b: only for Not selected. */}
      {notSelected && (
        <TextField
          label="Can re-apply from"
          type="date"
          min={toIstDateInput(now + DAY)}
          value={reapply}
          onChange={(e) => {
            setReapply(e.target.value);
            setDateError(reapplyDateError(e.target.value, currentTime()));
          }}
          error={dateError ?? action.fieldErrors.reapplyDate}
        />
      )}

      <Textarea
        label={notSelected ? "Reason (the startup will see it)" : "Note for the startup"}
        rows={3}
        maxLength={TEXT_MAX}
        showCount
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={noteProblem || action.fieldErrors.note || undefined}
      />

      <p className="text-body-sm text-on-surface-variant">
        {target.startupName} is notified on the portal and by email.{decision === "selected" ? " Selected opens Onboarding." : ""}
      </p>
      <ModalFooter onCancel={onClose}>
        <SubmitButton loading={action.pending} disabled={blocked}>
          Confirm decision
        </SubmitButton>
      </ModalFooter>
    </form>
  );
}
