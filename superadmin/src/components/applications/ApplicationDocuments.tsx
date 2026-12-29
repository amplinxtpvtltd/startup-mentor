"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { setDocumentVerifiedAction } from "@/app/(panel)/applications/actions";
import type { ApplicationDocument } from "@/lib/applications/types";
import { adminRoutes } from "@/lib/routes";
import { useServerAction } from "./useServerAction";

/**
 * "Documents" card of the Application detail page (prototype `application-detail.html`).
 * Each uploaded file: name, file name, View (new tab) and Download, its check status and a
 * "Mark verified" tick. A file never uploaded shows "Not uploaded" (or "Requested" after
 * "Request missing documents"). A new file the startup sent after submitting is a profile edit:
 * "New file waiting" opens it, and approving it there puts the file here.
 *
 * View / Download go to a route that checks the role and redirects to a short-lived signed
 * Storage link, so no file address is kept in the page.
 */
export function ApplicationDocuments({ applicationId, documents, canEdit }: { applicationId: string; documents: ApplicationDocument[]; canEdit: boolean }) {
  return (
    <section aria-labelledby="h-docs" className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-3">
      <h2 id="h-docs" className="text-title text-text-heading">
        Documents
      </h2>
      {documents.length === 0 ? (
        <p className="text-body-md text-text-caption">No documents on this application.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border-subtle">
          {documents.map((doc) => (
            <li key={doc.id} className="py-4 first:pt-0 last:pb-0 flex flex-col gap-1">
              <span className="text-label-md text-text-heading">{doc.name}</span>
              {doc.fileName ? (
                <UploadedDocument applicationId={applicationId} doc={doc} canEdit={canEdit} />
              ) : doc.requested ? (
                <StatusBadge kind="document" status="requested" className="self-start" />
              ) : (
                <StatusBadge kind="document" status="missing" className="self-start" />
              )}
              {doc.pendingEditId && (
                <Link href={adminRoutes.profileEdit(doc.pendingEditId)} className="inline-flex items-center gap-1 min-h-11 self-start text-label-md text-link hover:underline" aria-label={`Review the new file for ${doc.name}`}>
                  <Icon name="upload_file" size={18} />
                  New file waiting for your review
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Link look of the View / Download buttons. */
const FILE_BTN =
  "inline-flex items-center justify-center gap-1.5 h-11 lg:h-10 px-3 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md flex-1 lg:flex-none";

/** An uploaded document: file name, View / Download, status and the "Mark verified" tick. */
function UploadedDocument({ applicationId, doc, canEdit }: { applicationId: string; doc: ApplicationDocument; canEdit: boolean }) {
  const action = useServerAction();
  const verified = doc.status === "verified";

  // Tick / untick: saved on the server at once; the box is locked until it answers.
  function toggle(next: boolean) {
    action.run(() => setDocumentVerifiedAction(applicationId, doc.id, next), {
      success: next ? `${doc.name} marked verified` : `${doc.name} marked as not verified`,
    });
  }

  return (
    <>
      <p className="text-body-sm text-on-surface-variant break-all">{doc.fileName}</p>
      <div className="flex gap-2 pt-1">
        <a href={adminRoutes.applicationDocument(applicationId, doc.id)} target="_blank" rel="noopener noreferrer" className={FILE_BTN} aria-label={`View ${doc.name}`}>
          <Icon name="visibility" size={18} />
          <span>View</span>
        </a>
        <a href={adminRoutes.applicationDocument(applicationId, doc.id, true)} className={FILE_BTN} aria-label={`Download ${doc.name}`}>
          <Icon name="download" size={18} />
          <span>Download</span>
        </a>
      </div>
      <div className="flex items-center justify-between gap-2 pt-1">
        <StatusBadge kind="document" status={verified ? "verified" : "pending"} />
        {canEdit && (
          <label className="inline-flex items-center gap-1.5 min-h-11 cursor-pointer text-label-sm text-on-surface">
            <input
              type="checkbox"
              checked={verified}
              disabled={action.pending}
              onChange={(e) => toggle(e.target.checked)}
              aria-label={`Mark ${doc.name} verified`}
              className="w-4 h-4 rounded-sm accent-primary-container"
            />
            <span>{action.pending ? "Saving…" : "Mark verified"}</span>
          </label>
        )}
      </div>
      {action.error && (
        <p role="alert" className="text-body-sm text-status-error">
          {action.error}
        </p>
      )}
    </>
  );
}
