"use client";

import { useState, type DragEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { checkOnboardingFile, formatFileSize, type UploadedDoc } from "@/lib/startup/onboarding";

/**
 * One upload box for one signed document (Step 3 of Onboarding).
 *
 * Empty: a drag-and-drop zone that also opens the file picker on click / Enter.
 * Filled: a file row (name, size), a Preview link for files picked in this visit,
 *         and "Replace" until the documents are submitted.
 *
 * Checks in the browser (for quick feedback only; the server repeats them):
 * PDF only, at most 20 MB, not empty. The file's name is cut to 120 characters
 * before it is saved, and shown as plain text.
 *
 * The real file input is hidden but stays reachable (it is the "label" target),
 * so keyboard and screen-reader users can use the box.
 */
export function UploadBox({
  title,
  inputId,
  upload,
  previewUrl,
  locked,
  onFile,
  inputRef,
  rootRef,
}: {
  /** Document name, e.g. "Program Agreement". */
  title: string;
  inputId: string;
  upload: UploadedDoc | null | undefined;
  /** Temporary link to look at a file picked in this visit. */
  previewUrl?: string;
  /** True once submitted or verified: no changes allowed. */
  locked: boolean;
  /** Called with a file that passed the checks. */
  onFile: (file: File) => void;
  /** Lets the page open this box's file picker ("Re-upload document"). */
  inputRef: (element: HTMLInputElement | null) => void;
  /** Lets the page scroll this box into view ("Upload both signed documents"). */
  rootRef: (element: HTMLDivElement | null) => void;
}) {
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  /** Runs the checks; accepted files go to the page, rejected ones show a message. */
  function take(file: File) {
    const problem = checkOnboardingFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    onFile(file);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) take(file);
  }

  return (
    <div ref={rootRef} className={`flex flex-col rounded-xl p-3 sm:p-4 ${upload ? "bg-surface-container-low/70" : "bg-surface-card border border-border-subtle"}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-label-md text-text-heading">Signed {title}</span>
        <span className={`px-2 py-0.5 rounded-full text-label-sm shrink-0 ${upload ? "bg-status-success/10 text-status-success" : "bg-warning-container text-status-warning"}`}>
          {upload ? "Uploaded" : "To upload"}
        </span>
      </div>

      {upload ? (
        <div className="flex items-center gap-3 p-2.5 rounded-lg bg-surface-card">
          <span className="w-9 h-9 rounded-lg bg-surface-container text-primary-container flex items-center justify-center shrink-0">
            <Icon name="task" size={20} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-label-md text-text-heading truncate">{upload.name}</span>
            <span className="block text-body-sm text-text-caption">{formatFileSize(upload.size)}</span>
          </span>
          {previewUrl && (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener"
              aria-label={`Preview ${upload.name}`}
              className="w-9 h-9 rounded-lg text-text-caption hover:text-primary-container hover:bg-surface-container-low flex items-center justify-center shrink-0"
            >
              <Icon name="visibility" size={20} />
            </a>
          )}
          {!locked && (
            <label htmlFor={inputId} className="h-9 px-2 rounded-lg text-label-md text-primary-container hover:bg-surface-container-low flex items-center cursor-pointer shrink-0">
              Replace
            </label>
          )}
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center text-center p-5 rounded-lg border-2 border-dashed cursor-pointer transition-colors ${
            dragging ? "border-primary-container bg-surface-container" : "border-outline-variant bg-surface-container-low/40 hover:bg-surface-container-low"
          }`}
        >
          <span className="w-10 h-10 rounded-full bg-surface-container text-primary-container flex items-center justify-center mb-2">
            <Icon name="cloud_upload" size={22} />
          </span>
          <span className="text-label-md text-text-heading">
            Drag your signed PDF here, or <span className="text-primary-container underline">browse</span>
          </span>
          <span className="text-body-sm text-text-caption mt-1">PDF, up to 20 MB</span>
        </label>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) take(file);
          event.target.value = ""; // so picking the same file again still fires
        }}
      />
      {error && (
        <p role="alert" className="text-body-sm text-status-error mt-2">
          {error}
        </p>
      )}
    </div>
  );
}
