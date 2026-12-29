"use client";

/**
 * SOPs list (SA-18; prototype `sops.html`, Screen 24).
 *
 * Website: table SOP · Version · Updated · Status · Action. Mobile: one card per SOP and
 * "Upload SOP" fixed above the footer tabs. Every row has "Update" and "Delete"; Draft
 * rows also have "Publish" (publishes at once). Delete asks to confirm first.
 *
 * The list comes from the server (newest change first). Nothing is saved in the browser:
 * every button calls a server action, and the page re-renders with the server's data.
 * Buttons are hidden when the role may not edit (the server refuses anyway).
 */
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { publishSopAction } from "@/app/(panel)/sops/actions";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Sop } from "@/lib/sops";
import { DeleteSopModal } from "./DeleteSopModal";
import { SopFormModal } from "./SopFormModal";
import { updatedAgo } from "./sopRules";

/** Button looks from the prototype: outlined blue, filled blue, outlined red. */
const BTN = "inline-flex items-center justify-center rounded-lg text-label-md whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed";
const OUTLINE = "border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft";
const FILLED = "bg-primary-container hover:bg-primary-hover text-on-primary";
const DANGER = "border border-status-error text-status-error bg-surface-card hover:bg-error-container";

export function SopsView({ sops, canEdit, now }: { sops: Sop[]; canEdit: boolean; now: number }) {
  const { showToast } = useToast();
  // Which pop-up is open: the Upload / Update form (editing = null for a new SOP) or the Delete confirm.
  const [form, setForm] = useState<{ open: boolean; editing: Sop | null }>({ open: false, editing: null });
  const [deleting, setDeleting] = useState<Sop | null>(null);
  // Publish runs straight from the row: remember which row is busy and any error to show.
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  /** "Publish" on a Draft row. Shows a toast on success, an alert on failure. */
  function publish(sop: Sop) {
    setError(null);
    setPublishingId(sop.id);
    startTransition(async () => {
      const result = await publishSopAction(sop.id);
      setPublishingId(null);
      if (result.ok) showToast(`"${sop.title}" is published. Startups can see it now.`);
      else setError(result.message);
    });
  }

  /** Row buttons. `full` = mobile card (buttons share the width, 44 px tall). */
  function actions(sop: Sop, full: boolean) {
    const size = full ? "h-11 flex-1" : "h-9 px-4";
    return (
      <div className={full ? "flex gap-2" : "inline-flex items-center gap-2"}>
        <button type="button" onClick={() => setForm({ open: true, editing: sop })} aria-label={`Update: ${sop.title}`} className={`${BTN} ${size} ${OUTLINE}`}>
          Update
        </button>
        {sop.status === "draft" && (
          <button
            type="button"
            onClick={() => publish(sop)}
            disabled={publishingId === sop.id}
            aria-busy={publishingId === sop.id}
            aria-label={`Publish: ${sop.title}`}
            className={`${BTN} ${size} ${FILLED}`}
          >
            Publish
          </button>
        )}
        <button type="button" onClick={() => setDeleting(sop)} aria-label={`Delete: ${sop.title}`} className={`${BTN} ${size} ${DANGER}`}>
          Delete
        </button>
      </div>
    );
  }

  const openUpload = () => setForm({ open: true, editing: null });

  return (
    <div className="max-w-5xl">
      {/* Title row: "Upload SOP" sits on the right on the website. */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-headline-sm lg:text-headline-md text-text-heading">SOPs</h1>
          <p className="text-body-sm lg:text-body-md text-on-surface-variant mt-1">
            Upload and publish standard operating procedures. Startups see published SOPs only.
          </p>
        </div>
        {canEdit && (
          <button type="button" onClick={openUpload} className={`hidden lg:inline-flex h-11 px-5 shrink-0 ${BTN} ${FILLED}`}>
            Upload SOP
          </button>
        )}
      </div>

      {error && (
        <Alert tone="error" className="mt-5">
          {error}
        </Alert>
      )}

      {sops.length === 0 ? (
        <div className="mt-5 bg-surface-card rounded-xl border border-border-subtle">
          <EmptyState icon="menu_book" title="No SOPs yet." description={canEdit ? "Upload an SOP to get started." : undefined} />
        </div>
      ) : (
        <>
          {/* Website: table. */}
          <section aria-label="SOPs list" className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle bg-surface">
                  <th scope="col" className="px-6 py-3 text-label-sm text-text-caption">SOP</th>
                  <th scope="col" className="px-6 py-3 text-label-sm text-text-caption">Version</th>
                  <th scope="col" className="px-6 py-3 text-label-sm text-text-caption">Updated</th>
                  <th scope="col" className="px-6 py-3 text-label-sm text-text-caption">Status</th>
                  {canEdit && <th scope="col" className="px-6 py-3 text-label-sm text-text-caption text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {sops.map((sop) => (
                  <tr key={sop.id} className="animate-up">
                    <td className="px-6 py-4 text-label-md text-text-heading">{sop.title}</td>
                    <td className="px-6 py-4 text-body-sm text-on-surface-variant tabular-nums">{sop.version}</td>
                    <td className="px-6 py-4 text-body-sm text-on-surface-variant whitespace-nowrap">{updatedAgo(sop.updatedAt, now)}</td>
                    <td className="px-6 py-4">
                      <StatusBadge kind="sop" status={sop.status} />
                    </td>
                    {canEdit && <td className="px-6 py-4 text-right whitespace-nowrap">{actions(sop, false)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Mobile: one card per SOP. */}
          <section aria-label="SOPs list" className="lg:hidden mt-4 flex flex-col gap-3">
            {sops.map((sop) => (
              <article key={sop.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2 animate-up">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-title text-text-heading">{sop.title}</h2>
                  <StatusBadge kind="sop" status={sop.status} className="shrink-0" />
                </div>
                <p className="text-body-sm text-on-surface-variant tabular-nums">
                  {sop.version} · {updatedAgo(sop.updatedAt, now)}
                </p>
                {canEdit && actions(sop, true)}
              </article>
            ))}
          </section>
        </>
      )}

      {canEdit && (
        <>
          {/* Mobile: main action fixed above the footer tabs; the spacer keeps the last card visible above it. */}
          <div className="lg:hidden h-16" aria-hidden="true" />
          <div className="lg:hidden fixed bottom-16 inset-x-0 z-20 bg-surface-card border-t border-border-subtle px-4 py-2">
            <button type="button" onClick={openUpload} className={`w-full h-11 ${BTN} ${FILLED}`}>
              Upload SOP
            </button>
          </div>

          <SopFormModal open={form.open} editing={form.editing} onClose={() => setForm({ open: false, editing: null })} />
          <DeleteSopModal sop={deleting} onClose={() => setDeleting(null)} />
        </>
      )}
    </div>
  );
}
