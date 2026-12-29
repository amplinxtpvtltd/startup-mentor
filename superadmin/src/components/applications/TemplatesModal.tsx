"use client";

import { useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import type { ActionResult } from "@/lib/backend";
import { TEMPLATE_MAX_BYTES } from "@/lib/applications/rules";
import { ModalFooter } from "./formParts";
import { useServerAction } from "./useServerAction";

/**
 * Pop-up "Upload document templates": the blank documents people download, sign and upload.
 * Used for startups (Applications → Onboarding) and mentors (Mentors → Approve). "Replace file" picks a new PDF for a row
 * (shown as the next version until saved); "Save templates" uploads the picked files.
 * The browser check (PDF, ≤ 10 MB) is only for quick feedback: the server action re-checks the
 * file type, content and size. No virus scanner is connected yet.
 */
export interface TemplatesModalProps {
  open: boolean;
  onClose: () => void;
  /** Who downloads and signs them, in one sentence. */
  description: string;
  /** The documents, in order. `kind` is the form field name. */
  docs: readonly { kind: string; name: string }[];
  /** The newest version of each document that has one. */
  templates: readonly { kind: string; fileName: string; version: number }[];
  onSave: (data: FormData) => Promise<ActionResult>;
}

export function TemplatesModal({ open, onClose, description, ...form }: TemplatesModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Upload document templates" description={description}>
      <TemplatesForm {...form} onClose={onClose} />
    </Modal>
  );
}

function TemplatesForm({ docs, templates, onSave, onClose }: Omit<TemplatesModalProps, "open" | "description">) {
  const [picked, setPicked] = useState<Partial<Record<string, File>>>({});
  const [pickError, setPickError] = useState<string | null>(null);
  const inputs = useRef<Partial<Record<string, HTMLInputElement | null>>>({});
  const action = useServerAction();

  /** Keeps a chosen file for one row after a quick PDF / size check. */
  function choose(kind: string, file: File | undefined) {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== "application/pdf")) {
      setPickError("Choose a PDF file.");
      return;
    }
    if (file.size > TEMPLATE_MAX_BYTES) {
      setPickError("Choose a PDF of 10 MB or less.");
      return;
    }
    setPickError(null);
    setPicked((current) => ({ ...current, [kind]: file }));
  }

  function save() {
    const data = new FormData();
    for (const { kind } of docs) {
      const file = picked[kind];
      if (file) data.append(kind, file);
    }
    action.run(() => onSave(data), { success: "Templates saved", onSuccess: onClose });
  }

  const nothingPicked = Object.keys(picked).length === 0;

  return (
    <div className="flex flex-col gap-4">
      {action.error && <Alert className="mb-0">{action.error}</Alert>}
      <ul className="flex flex-col divide-y divide-border-subtle border border-border-subtle rounded-lg">
        {docs.map(({ kind, name }) => {
          const current = templates.find((t) => t.kind === kind);
          const file = picked[kind];
          // A picked file is shown as the next version until it is saved.
          const version = file ? (current?.version ?? 0) + 1 : current?.version;
          return (
            <li key={kind} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-label-md text-text-heading">{name}</span>
                  {version !== undefined && <Badge tone={file ? "blue" : "grey"}>v{version}</Badge>}
                </div>
                <span className="text-body-sm text-on-surface-variant break-all">{file ? file.name : (current?.fileName ?? "No template uploaded yet")}</span>
              </div>
              <input
                ref={(el) => {
                  inputs.current[kind] = el;
                }}
                type="file"
                accept="application/pdf,.pdf"
                hidden
                onChange={(e) => {
                  choose(kind, e.target.files?.[0]);
                  e.target.value = ""; // allow picking the same file again
                }}
              />
              <button
                type="button"
                onClick={() => inputs.current[kind]?.click()}
                aria-label={`Replace file — ${name}`}
                className="h-11 px-4 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md whitespace-nowrap shrink-0 w-full sm:w-auto"
              >
                Replace file
              </button>
            </li>
          );
        })}
      </ul>
      {pickError && (
        <p role="alert" className="text-body-sm text-status-error">
          {pickError}
        </p>
      )}
      <ModalFooter onCancel={onClose}>
        <button
          type="button"
          onClick={save}
          disabled={nothingPicked || action.pending}
          aria-busy={action.pending}
          className="h-12 sm:h-11 px-6 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md disabled:bg-disabled-bg disabled:text-disabled-text disabled:cursor-not-allowed"
        >
          {action.pending ? "Saving…" : "Save templates"}
        </button>
      </ModalFooter>
    </div>
  );
}
