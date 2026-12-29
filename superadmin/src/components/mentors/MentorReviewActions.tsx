"use client";

import { useState, useTransition } from "react";
import { approveMentorAction, notApproveMentorAction, requestChangesAction } from "@/app/(panel)/mentors/review/[id]/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { CHANGE_ITEMS, type ApprovalType, type ChangeItem } from "@/lib/mentors/model";
import { checkReason, LIMITS } from "@/lib/mentors/rules";
import { DecisionBar, ReasonModal, dangerOutline } from "./DecisionParts";

/**
 * Decision buttons of a pending mentor approval (only rendered while "Pending approval" and for
 * roles that may edit).
 *   Onboarding:     Approve · Request changes (17b) · Not approved (17c)
 *   Profile change: Approve · Reject (PRD §6.4: profile changes are Approve / Reject)
 * After a decision the server refreshes the page: the banner shows the result and this bar goes away.
 */
export function MentorReviewActions({ approvalId, type, mentorName }: { approvalId: string; type: ApprovalType; mentorName: string }) {
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<"changes" | "no" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approving, startApprove] = useTransition();
  const onboarding = type === "onboarding";

  function approve() {
    setError(null);
    startApprove(async () => {
      const result = await approveMentorAction(approvalId);
      if (result.ok) showToast(onboarding ? `${mentorName} is approved.` : "Profile change accepted.");
      else setError(result.message);
    });
  }

  return (
    <>
      {error && <Alert className="mt-5 mb-0">{error}</Alert>}
      <DecisionBar
        rows={onboarding ? 3 : 2}
        info={onboarding ? "Approving makes the mentor Active and visible to startups, and sends a welcome email." : "Approving publishes the change on the mentor's profile and notifies the mentor."}
      >
        <Button variant="secondary" className={`order-3 lg:order-1 ${dangerOutline}`} onClick={() => setDialog("no")} disabled={approving}>
          {onboarding ? "Not approved" : "Reject"}
        </Button>
        {onboarding && (
          <Button variant="secondary" className="order-2 w-full lg:w-auto h-12 lg:h-11 border-primary-container! text-primary-container!" onClick={() => setDialog("changes")} disabled={approving}>
            Request changes
          </Button>
        )}
        <Button className="order-1 lg:order-3 w-full lg:w-auto h-12 lg:h-11" onClick={approve} loading={approving}>
          Approve
        </Button>
      </DecisionBar>

      <ReasonModal
        open={dialog === "no"}
        onClose={() => setDialog(null)}
        title={onboarding ? "Not approved" : "Reject change"}
        submitLabel={onboarding ? "Not approved" : "Reject"}
        onSubmit={async (reason) => {
          const result = await notApproveMentorAction(approvalId, reason);
          if (result.ok) showToast(onboarding ? `${mentorName} was not approved.` : "Profile change rejected.");
          return result;
        }}
      />
      <Modal open={dialog === "changes"} onClose={() => setDialog(null)} title="Request changes" icon="edit_note">
        <ChangesForm
          onClose={() => setDialog(null)}
          onSubmit={async (items, note) => {
            const result = await requestChangesAction(approvalId, items, note);
            if (result.ok) showToast(`Changes requested from ${mentorName}.`);
            return result;
          }}
        />
      </Modal>
    </>
  );
}

/**
 * Request changes form (17b): tick the items to fix + a note for the mentor. Starts empty.
 * "Send to mentor" stays off until at least one item is ticked and a note is written.
 */
function ChangesForm({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (items: ChangeItem[], note: string) => Promise<{ ok: boolean; message?: string; fieldErrors?: Record<string, string> }>;
}) {
  const [items, setItems] = useState<ChangeItem[]>([]);
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState({ items: false, note: false });
  const [message, setMessage] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const itemError = items.length === 0 ? "Choose at least one item." : null;
  const noteError = checkReason(note, "Add a note.");

  function toggle(item: ChangeItem, on: boolean) {
    setItems((current) => (on ? [...current, item] : current.filter((x) => x !== item)));
    setTouched((t) => ({ ...t, items: true }));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched({ items: true, note: true });
    if (itemError || noteError) return;
    setMessage(null);
    startTransition(async () => {
      const result = await onSubmit(items, note.trim());
      if (result.ok) {
        onClose();
        return;
      }
      if (result.fieldErrors) setServerErrors(result.fieldErrors);
      else setMessage(result.message ?? null);
    });
  }

  const shownItemError = serverErrors.items ?? (touched.items ? itemError : null);
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {message && <Alert className="mb-0">{message}</Alert>}
      <fieldset className="flex flex-col gap-1" aria-describedby={shownItemError ? "chg-items-error" : undefined}>
        <legend className="text-label-md text-on-surface mb-1">Which items need changes?</legend>
        {CHANGE_ITEMS.map((item) => (
          <label key={item} className="flex items-center gap-3 min-h-11 cursor-pointer text-body-md text-on-surface">
            <input type="checkbox" className="w-5 h-5 accent-primary-container" checked={items.includes(item)} onChange={(e) => toggle(item, e.target.checked)} />
            <span>{item}</span>
          </label>
        ))}
        {shownItemError && (
          <p id="chg-items-error" className="text-body-sm text-status-error">
            {shownItemError}
          </p>
        )}
      </fieldset>
      <Textarea
        label="Note for the mentor"
        rows={3}
        maxLength={LIMITS.reasonMax}
        showCount
        value={note}
        hint="The mentor sees this list and can fix each item."
        onChange={(e) => {
          setNote(e.target.value);
          setTouched((t) => ({ ...t, note: true }));
          setServerErrors((s) => ({ ...s, note: "" }));
        }}
        error={serverErrors.note || (touched.note && noteError ? noteError : undefined)}
      />
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} disabled={!!itemError || !!noteError}>
          Send to mentor
        </Button>
      </div>
    </form>
  );
}
