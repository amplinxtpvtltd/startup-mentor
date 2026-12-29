"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatFileSize } from "@/lib/startup/onboarding";
import type { RegistrationDoc, UploadedDoc } from "@/lib/startup/registration";

/** A small text + icon button (label hides on phones). */
function ActionButton({ label, icon, className, onClick }: { label: string; icon: string; className: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`h-9 px-2.5 rounded-lg inline-flex items-center gap-1 text-label-md transition-colors ${className}`}>
      <Icon name={icon} size={18} />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

/**
 * One document line of registration step 5.
 *
 * Empty pitch deck: a big drop zone. Everything else: an icon, the name with a Required / Optional
 * tag, then a hint (empty) or the file name and size (filled), and the buttons Upload, or Preview /
 * Replace / Remove. Files can also be dragged onto the line.
 *
 * Checks (for quick feedback only; the server repeats them): type (PDF, or PDF/JPG) and size.
 */
export function DocumentRow({
  doc,
  file,
  busy,
  error,
  onPick,
  onRemove,
  onError,
  rowRef,
}: {
  doc: RegistrationDoc;
  file: UploadedDoc | undefined;
  /** The file is being uploaded or removed: the buttons wait. */
  busy: boolean;
  error: string;
  onPick: (file: File) => void;
  onRemove: () => void;
  onError: (message: string) => void;
  /** Lets the page scroll this row into view. */
  rowRef: (element: HTMLDivElement | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const pick = () => {
    if (!busy) input.current?.click();
  };
  const types: readonly string[] = doc.types;

  function take(picked: File | undefined) {
    if (!picked || busy) return;
    if (!types.includes(picked.type)) return onError(types.length > 1 ? "Use a PDF or JPG file." : "Use a PDF file.");
    if (picked.size > doc.maxMB * 1024 * 1024) return onError(`File is larger than ${doc.maxMB} MB.`);
    onPick(picked);
  }

  return (
    <div
      ref={rowRef}
      aria-invalid={error ? true : undefined}
      onDragEnter={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        take(event.dataTransfer.files[0]);
      }}
      className={`rounded-xl border transition-colors ${error ? "border-status-error bg-error-container/20" : dragging ? "border-primary-container bg-surface-container-low" : "border-border-subtle"}`}
    >
      <input
        ref={input}
        type="file"
        accept={doc.accept}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => {
          take(event.target.files?.[0]);
          event.target.value = ""; // so picking the same file again still fires
        }}
      />

      {!file && doc.id === "pitch" ? (
        <button type="button" onClick={pick} className="w-full flex flex-col items-center justify-center text-center p-6 sm:p-8 rounded-xl hover:bg-surface-container-low transition-colors">
          <span className="w-12 h-12 rounded-full bg-surface-container-low flex items-center justify-center text-primary-container mb-2">
            <Icon name="cloud_upload" size={26} />
          </span>
          <span className="text-title text-on-surface">
            <span className="text-primary-container">{busy ? "Uploading…" : "Upload pitch deck"}</span>
            <span className="hidden sm:inline"> or drag &amp; drop</span>
          </span>
          <span className="text-body-sm text-text-caption mt-1">{doc.hint}</span>
        </button>
      ) : (
        <div className="flex items-center gap-3 p-3 sm:p-4">
          <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-surface-container-low ${file ? "text-primary-container" : "text-text-caption"}`}>
            <Icon name={file ? (/\.pdf$/i.test(file.name) ? "picture_as_pdf" : "image") : doc.icon} size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-label-md text-text-heading flex items-center gap-2 flex-wrap">
              {doc.label}
              <span className={`text-label-sm uppercase tracking-wider px-1.5 py-0.5 rounded ${doc.required ? "bg-error-container/60 text-status-error" : "bg-surface-container-low text-text-caption"}`}>
                {doc.required ? "Required" : "Optional"}
              </span>
            </p>
            {file ? (
              <p className="flex items-center gap-1 mt-0.5 text-body-sm min-w-0">
                <Icon name="check_circle" size={15} filled className="text-status-success shrink-0" />
                <span className="text-on-surface truncate">{file.name}</span>
                <span className="text-text-caption shrink-0">{`· ${formatFileSize(file.size)}`}</span>
              </p>
            ) : (
              <p className="text-body-sm text-text-caption mt-0.5">{doc.hint}</p>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {file && busy ? (
              <span className="text-body-sm text-text-caption" role="status">Working…</span>
            ) : file ? (
              <>
                {file.url && <ActionButton label="Preview" icon="visibility" className="text-primary-container hover:bg-surface-container-low" onClick={() => window.open(file.url, "_blank", "noopener")} />}
                <ActionButton label="Replace" icon="sync" className="text-secondary hover:bg-surface-container-low" onClick={pick} />
                <ActionButton label="Remove" icon="delete" className="text-text-caption hover:text-status-error hover:bg-error-container/40" onClick={onRemove} />
              </>
            ) : (
              <button type="button" aria-label={`Upload ${doc.label}`} onClick={pick} className="h-9 px-3 rounded-lg bg-surface-container-low hover:bg-[#e6eeff] text-primary-container text-label-md inline-flex items-center gap-1 transition-colors">
                <Icon name="upload" size={18} />
                <span>{busy ? "Uploading…" : "Upload"}</span>
              </button>
            )}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-body-sm text-status-error px-4 pb-3 -mt-1">
          {error}
        </p>
      )}
    </div>
  );
}
