"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { rejectApplicationAction, requestDocumentsAction, shortlistAction } from "@/app/(panel)/applications/actions";
import { TEXT_MAX } from "@/lib/applications/rules";
import { ActionBar, BarButton } from "./ActionBar";
import { CheckRow, ModalFooter, SubmitButton } from "./formParts";
import { ReasonModal } from "./ReasonModal";
import { useServerAction } from "./useServerAction";

/**
 * Action bar of the Application detail page (prototype `application-detail.html`):
 *   Shortlist ................. moves the startup to Selection rounds (hidden once shortlisted)
 *   Request missing documents  pop-up: tick the missing files + optional note (hidden when nothing is missing)
 *   Reject .................... pop-up: a reason is required; the startup sees it
 * The page only renders this while the application is still open and the role may edit.
 * Every choice is saved by a server action; the page then reloads its data from the server.
 */
export function ApplicationActions({
  applicationId,
  startupName,
  primaryContact,
  canShortlist,
  missingDocs,
}: {
  applicationId: string;
  startupName: string;
  primaryContact: string;
  canShortlist: boolean;
  /** Documents not uploaded and not requested yet. */
  missingDocs: { id: string; name: string }[];
}) {
  const [dialog, setDialog] = useState<"request" | "reject" | null>(null);
  const shortlist = useServerAction();
  const close = () => setDialog(null);

  return (
    <>
      {shortlist.error && <Alert className="mt-6 mb-0">{shortlist.error}</Alert>}
      <ActionBar spacerClass="h-48">
        {missingDocs.length > 0 && (
          <BarButton variant="outline" className="order-2 lg:order-1" onClick={() => setDialog("request")}>
            Request missing documents
          </BarButton>
        )}
        <BarButton variant="reject" className="order-3 lg:order-2" onClick={() => setDialog("reject")}>
          Reject
        </BarButton>
        {canShortlist && (
          <BarButton
            variant="primary"
            className="order-1 lg:order-3"
            loading={shortlist.pending}
            onClick={() => shortlist.run(() => shortlistAction(applicationId), { success: `${startupName} shortlisted` })}
          >
            Shortlist
          </BarButton>
        )}
      </ActionBar>

      <Modal open={dialog === "request"} onClose={close} title="Request missing documents" description={`${primaryContact} will be asked to upload the documents you choose.`}>
        <RequestDocsForm applicationId={applicationId} missingDocs={missingDocs} onClose={close} />
      </Modal>

      <ReasonModal
        open={dialog === "reject"}
        onClose={close}
        title="Reject application?"
        intro={`Reject the application from ${startupName}? The startup sees the reason.`}
        label="Reason"
        emptyMessage="Enter a reason."
        submitLabel="Reject application"
        success="Application rejected"
        onSubmit={(reason) => rejectApplicationAction(applicationId, reason)}
      />
    </>
  );
}

/** The Request-missing-documents form: all missing files ticked by default, optional note. */
function RequestDocsForm({ applicationId, missingDocs, onClose }: { applicationId: string; missingDocs: { id: string; name: string }[]; onClose: () => void }) {
  const [chosen, setChosen] = useState<string[]>(() => missingDocs.map((d) => d.id));
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const action = useServerAction();
  const noneChosen = chosen.length === 0;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTried(true);
    if (noneChosen) return;
    action.run(() => requestDocumentsAction(applicationId, chosen, note.trim()), { success: "Documents requested", onSuccess: onClose });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {action.error && <Alert className="mb-0">{action.error}</Alert>}
      <fieldset className="flex flex-col" aria-describedby={tried && noneChosen ? "req-docs-error" : undefined}>
        <legend className="text-label-md text-on-surface mb-1">Documents to request</legend>
        {missingDocs.map((doc) => (
          <CheckRow
            key={doc.id}
            checked={chosen.includes(doc.id)}
            onChange={(on) => setChosen((list) => (on ? [...list, doc.id] : list.filter((id) => id !== doc.id)))}
          >
            {doc.name}
          </CheckRow>
        ))}
        {tried && noneChosen && (
          <p id="req-docs-error" role="alert" className="text-body-sm text-status-error">
            Choose at least one document.
          </p>
        )}
      </fieldset>
      <Textarea
        label="Note to the startup (optional)"
        rows={3}
        maxLength={TEXT_MAX}
        showCount
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={action.fieldErrors.note}
      />
      <ModalFooter onCancel={onClose}>
        <SubmitButton loading={action.pending}>Send request</SubmitButton>
      </ModalFooter>
    </form>
  );
}
