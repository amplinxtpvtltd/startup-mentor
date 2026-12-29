"use client";

import { useId } from "react";
import { Icon } from "@/components/ui/Icon";
import { MENTOR_DOCS, type MentorDocKey } from "@/lib/mentors/rules";
import { fileSize, StepCard } from "./parts";

/**
 * Step 4 — Signed documents: one uploader each for the signed NDA and MoA (PDF only, ≤ 10 MB,
 * both required). Files stay in the browser's memory until "Create mentor" sends them to the
 * server, which checks them again (type, size, PDF signature).
 */
export function StepDocuments({
  docs,
  onFile,
  errorOf,
}: {
  docs: Record<MentorDocKey, File | null>;
  onFile: (key: MentorDocKey, file: File | null) => void;
  errorOf: (key: string) => string | undefined;
}) {
  const baseId = useId();
  return (
    <StepCard title="Signed documents">
      <p className="text-body-md text-on-surface-variant">Upload the mentor&apos;s signed NDA and MoA. PDF only, up to 10 MB each. Both are required.</p>
      <div className="flex flex-col gap-3">
        {MENTOR_DOCS.map((doc) => {
          const file = docs[doc.key];
          const error = errorOf(doc.key);
          const inputId = `${baseId}-${doc.key}`;
          return (
            <div key={doc.key} className="rounded-lg border border-border-subtle p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Icon name={doc.icon} className="text-primary-container" />
                  <span className="text-label-md text-text-heading">{doc.label}</span>
                </div>
                <label
                  htmlFor={inputId}
                  className="h-11 px-4 inline-flex items-center rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md cursor-pointer focus-within:ring-2 focus-within:ring-primary-container/30"
                >
                  {file ? "Replace" : "Upload PDF"}
                  <input
                    id={inputId}
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    aria-describedby={error ? `${inputId}-error` : undefined}
                    onChange={(e) => {
                      onFile(doc.key, e.target.files?.[0] ?? null);
                      e.target.value = ""; // allow picking the same file again after a fix
                    }}
                  />
                </label>
              </div>
              <p className={`text-body-sm break-all ${file ? "text-green-text" : "text-on-surface-variant"}`}>{file ? `${file.name} · ${fileSize(file.size)}` : "No file chosen."}</p>
              {error && (
                <p id={`${inputId}-error`} className="text-body-sm text-status-error">
                  {error}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </StepCard>
  );
}
