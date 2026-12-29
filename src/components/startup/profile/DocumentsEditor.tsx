"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatFileSize } from "@/lib/startup/onboarding";
import { DOC_RULES, type DocId, type DocRule, type PendingChange, type PickedDoc, type StoredDoc } from "@/lib/startup/profile";

/** True when the picked file is an allowed type (by MIME type or by its ending). */
function typeAllowed(rule: DocRule, file: File): boolean {
  return (
    rule.types.includes(file.type) ||
    (rule.types.includes("application/pdf") && /\.pdf$/i.test(file.name)) ||
    (rule.types.includes("image/jpeg") && /\.jpe?g$/i.test(file.name))
  );
}

/**
 * The "Documents" card of Profile edit (Startup PRD S-17).
 * A new pitch deck publishes straight away; replacing a company document needs AmpliNxt's approval.
 *
 * Picked files wait in `picked` until "Save changes". Each file is checked here for quick
 * feedback (type and size); the server repeats the checks and keeps only the real file in private storage.
 */
export function DocumentsEditor({
  documents,
  picked,
  pending,
  onPick,
}: {
  documents: Partial<Record<DocId, StoredDoc>>;
  picked: Partial<Record<DocId, PickedDoc>>;
  pending: PendingChange[];
  onPick: (id: DocId, file: PickedDoc) => void;
}) {
  const [error, setError] = useState("");

  function handleFile(rule: DocRule, file: File | undefined) {
    if (!file) return;
    if (!typeAllowed(rule, file)) return setError(`${rule.label}: this file type is not allowed.`);
    if (file.size > rule.maxMB * 1024 * 1024) return setError(`${rule.label}: the file is ${formatFileSize(file.size)}. The limit is ${rule.maxMB} MB.`);
    setError("");
    onPick(rule.id, { name: file.name.slice(0, 120), size: file.size, file });
  }

  return (
    <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6" aria-labelledby="docs-h">
      <h2 id="docs-h" className="text-headline-sm text-text-heading flex items-center gap-2 mb-1">
        <Icon name="folder" className="text-primary-container" size={24} />
        Documents
      </h2>
      <p className="text-body-sm text-text-caption mb-4">Replacing a company document needs AmpliNxt approval. A new pitch deck publishes straight away.</p>
      <ul className="flex flex-col gap-2">
        {DOC_RULES.map((rule) => {
          const current = documents[rule.id];
          const pick = picked[rule.id];
          const waiting = pending.find((change) => change.key === `doc:${rule.id}`);
          const inputId = `file-${rule.id}`;
          const sub = pick
            ? `New: ${pick.name} · ${formatFileSize(pick.size)} (save to apply)`
            : waiting
              ? `Requested: ${waiting.to} (waiting for approval)`
              : current
                ? `${current.name}${current.size ? ` · ${formatFileSize(current.size)}` : ""}`
                : "Not uploaded";
          return (
            <li key={rule.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg bg-surface-container-low">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-9 h-9 rounded-lg bg-surface-card text-primary-container flex items-center justify-center shrink-0">
                  <Icon name="description" size={20} />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-label-md text-text-heading">
                    {rule.label}
                    {rule.key && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-status-warning text-label-sm">
                        <Icon name="lock" size={12} />
                        Requires approval
                      </span>
                    )}
                  </p>
                  <p className={`text-body-sm truncate ${pick || waiting ? "text-status-warning" : "text-text-caption"}`}>{sub}</p>
                </div>
              </div>
              <input
                id={inputId}
                type="file"
                accept={rule.accept}
                tabIndex={-1}
                className="sr-only"
                onChange={(event) => {
                  handleFile(rule, event.target.files?.[0]);
                  event.target.value = ""; // so picking the same file again still fires
                }}
              />
              <label
                htmlFor={inputId}
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    document.getElementById(inputId)?.click();
                  }
                }}
                className="h-10 px-4 rounded-lg bg-surface-card border border-border-subtle text-label-md text-primary-container hover:bg-surface-container cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
              >
                <Icon name="upload" size={18} />
                {current || pick ? "Replace" : "Upload"}
              </label>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-body-sm text-status-error mt-2">
          {error}
        </p>
      )}
    </section>
  );
}
