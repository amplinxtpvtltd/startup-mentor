"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { rejectOnboardingDocsAction, verifyOnboardingAction } from "@/app/(panel)/applications/onboarding/actions";
import { TEXT_MAX, reasonError } from "@/lib/applications/rules";
import { ONBOARDING_DOC_KINDS, ONBOARDING_DOC_NAME, type OnboardingDocKind } from "@/lib/applications/types";
import { ActionBar, BarButton } from "./ActionBar";
import { CheckRow, ModalFooter, SubmitButton } from "./formParts";
import { useServerAction } from "./useServerAction";

/**
 * Action bar of the Verify documents page (prototype `verify-docs.html`, Screens 15a / 15b):
 *   Verify and mark Onboarded → both documents verified; the startup gets Boot Camp, Mentors
 *                               and Investor Connect
 *   Reject documents          → pop-up: tick the document(s) + a reason the startup sees; the
 *                               startup can upload again
 * The page renders this only while both files are uploaded, nothing is decided and the role
 * may edit. Each choice is saved by a server action; the page then reloads from the server.
 */
export function VerifyDocsActions({ onboardingId, startupName }: { onboardingId: string; startupName: string }) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const verify = useServerAction();

  return (
    <>
      {verify.error && <Alert className="mt-5 mb-0">{verify.error}</Alert>}
      <ActionBar spacerClass="h-36">
        <BarButton variant="reject" className="order-2 lg:order-1" onClick={() => setRejectOpen(true)}>
          Reject documents
        </BarButton>
        <BarButton
          variant="primary"
          className="order-1 lg:order-2"
          loading={verify.pending}
          onClick={() => verify.run(() => verifyOnboardingAction(onboardingId), { success: `${startupName} is onboarded` })}
        >
          Verify and mark Onboarded
        </BarButton>
      </ActionBar>

      <Modal open={rejectOpen} onClose={() => setRejectOpen(false)} title="Reject documents">
        <RejectDocsForm onboardingId={onboardingId} onClose={() => setRejectOpen(false)} />
      </Modal>
    </>
  );
}

/** Pop-up form: which documents + reason. The red button stays off until both are given. */
function RejectDocsForm({ onboardingId, onClose }: { onboardingId: string; onClose: () => void }) {
  const [kinds, setKinds] = useState<OnboardingDocKind[]>([]);
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const action = useServerAction();
  const reasonProblem = reasonError(reason);
  const noDoc = kinds.length === 0;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (reasonProblem || noDoc) return;
    action.run(() => rejectOnboardingDocsAction(onboardingId, kinds, reason.trim()), { success: "Documents rejected", onSuccess: onClose });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {action.error && !action.fieldErrors.reason && <Alert className="mb-0">{action.error}</Alert>}
      <fieldset className="flex flex-col" aria-describedby={touched && noDoc ? "rej-doc-error" : undefined}>
        <legend className="text-label-md text-on-surface mb-1">Which documents?</legend>
        {ONBOARDING_DOC_KINDS.map((kind) => (
          <CheckRow
            key={kind}
            checked={kinds.includes(kind)}
            onChange={(on) => {
              setTouched(true);
              setKinds((list) => (on ? [...list, kind] : list.filter((k) => k !== kind)));
            }}
          >
            {ONBOARDING_DOC_NAME[kind]}
          </CheckRow>
        ))}
        {touched && noDoc && (
          <p id="rej-doc-error" role="alert" className="text-body-sm text-status-error">
            Choose at least one document.
          </p>
        )}
      </fieldset>
      <Textarea
        label="Reason (the startup will see it)"
        rows={3}
        maxLength={TEXT_MAX}
        showCount
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setTouched(true);
        }}
        error={(touched && reasonProblem) || action.fieldErrors.reason}
      />
      <p className="text-body-sm text-on-surface-variant">The startup can upload the document again.</p>
      <ModalFooter onCancel={onClose}>
        <SubmitButton danger loading={action.pending} disabled={!!reasonProblem || noDoc}>
          Reject documents
        </SubmitButton>
      </ModalFooter>
    </form>
  );
}
