"use client";

/**
 * Upload SOP / Update SOP pop-up (SA-18; prototype `sops.html`, pop-up 24a).
 *
 * Fields: Title · Version · PDF file ("Choose file" / "Replace file" / "Remove file") · "Publish now".
 * "Startups see published SOPs only."
 * Rules (checked here for feedback, and again on the server): title and version required;
 * when updating, the version must differ from the current one; a PDF under 10 MB.
 * Update opens with the SOP's title and current file, and the next version suggested (v2 → v3).
 * Keeping the current file on update is allowed; "Remove file" clears it and Save then asks for a PDF.
 *
 * Centred window on the website, bottom sheet on phones (shared `Modal`). The form is only
 * mounted while the pop-up is open, so it starts fresh each time.
 */
import { useRef, useState, useTransition, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { saveSopAction } from "@/app/(panel)/sops/actions";
import type { Sop } from "@/lib/sops";
import { SOP_TITLE_MAX, SOP_VERSION_MAX, checkSopFields, checkSopFile, nextVersion, type SopFieldErrors } from "./sopRules";

export function SopFormModal({ open, editing, onClose }: { open: boolean; editing: Sop | null; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={editing ? "Update SOP" : "Upload SOP"} icon="upload_file">
      <SopForm editing={editing} onClose={onClose} />
    </Modal>
  );
}

function SopForm({ editing, onClose }: { editing: Sop | null; onClose: () => void }) {
  const { showToast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  // Form values. Update starts with the SOP's title, the next version and its current file.
  const [title, setTitle] = useState(editing?.title ?? "");
  const [version, setVersion] = useState(editing ? nextVersion(editing.version) : "");
  const [publish, setPublish] = useState(editing?.status === "published");
  const [file, setFile] = useState<File | null>(null);
  // true while an update keeps its current stored file (no new file chosen, not removed).
  const [keepFile, setKeepFile] = useState(editing !== null);
  // Errors: shown per field once it was touched, or for all fields after "Save SOP".
  const [touched, setTouched] = useState<{ title?: boolean; version?: boolean }>({});
  const [showAll, setShowAll] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<SopFieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);

  const checks = checkSopFields(title, version, editing?.version);
  const titleError = (showAll || touched.title ? checks.title : undefined) ?? serverErrors.title;
  const versionError = (showAll || touched.version ? checks.version : undefined) ?? serverErrors.version;
  const shownFileError = fileError ?? serverErrors.file ?? null;
  const fileName = file?.name ?? (keepFile && editing ? editing.fileName : null);

  /** A file was picked: keep it only when it is a PDF under 10 MB. */
  function onFileChange(picked: File | undefined) {
    if (!picked) return;
    const problem = checkSopFile(picked);
    setFileError(problem);
    setServerErrors((e) => ({ ...e, file: undefined }));
    if (!problem) {
      setFile(picked);
      setKeepFile(false);
    }
  }

  /** "Remove file": clears the chosen (or current) file; the input is reset so the same file can be picked again. */
  function removeFile() {
    setFile(null);
    setKeepFile(false);
    setFileError(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  /** "Save SOP": check everything, then send the form to the server action. */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowAll(true);
    setMessage(null);
    const missingFile = !fileName && !fileError ? "Choose a PDF file." : null;
    if (missingFile) setFileError(missingFile);
    if (Object.keys(checks).length > 0 || fileError || missingFile) return;

    const data = new FormData();
    if (editing) data.set("id", editing.id);
    data.set("title", title.trim());
    data.set("version", version.trim());
    if (publish) data.set("publish", "on");
    data.set("keepFile", keepFile ? "1" : "0");
    if (file) data.set("file", file);

    startTransition(async () => {
      const result = await saveSopAction(data);
      if (result.ok) {
        const t = title.trim();
        const v = version.trim();
        showToast(`"${t}" ${v} ${publish ? "is published. Startups can see it now." : "is saved as a draft. Startups cannot see it yet."}`);
        onClose();
      } else {
        setMessage(result.message);
        setServerErrors((result.fieldErrors ?? {}) as SopFieldErrors);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {message && (
        <Alert tone="error" className="mb-0">
          {message}
        </Alert>
      )}

      <TextField
        label="Title"
        value={title}
        maxLength={SOP_TITLE_MAX}
        autoComplete="off"
        error={titleError}
        onChange={(e) => {
          setTitle(e.target.value);
          setTouched((t) => ({ ...t, title: true }));
          setServerErrors((s) => ({ ...s, title: undefined }));
        }}
        onBlur={() => setTouched((t) => ({ ...t, title: true }))}
      />
      <TextField
        label="Version"
        value={version}
        maxLength={SOP_VERSION_MAX}
        autoComplete="off"
        className="tabular-nums"
        error={versionError}
        onChange={(e) => {
          setVersion(e.target.value);
          setTouched((t) => ({ ...t, version: true }));
          setServerErrors((s) => ({ ...s, version: undefined }));
        }}
        onBlur={() => setTouched((t) => ({ ...t, version: true }))}
      />

      {/* File area: name of the chosen file, "Choose / Replace file" (opens the file picker) and "Remove file". */}
      <div className="flex flex-col gap-1.5">
        <div
          className={`rounded-lg border bg-surface-container-low p-3 flex flex-wrap items-center justify-between gap-3 ${
            shownFileError ? "border-status-error" : "border-outline-variant"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Icon name="description" className="text-primary-container shrink-0" />
            <span className="text-body-sm text-on-surface truncate">{fileName ?? "No file chosen"}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              aria-describedby={shownFileError ? "sop-file-error" : undefined}
              className="h-11 sm:h-9 px-3 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md whitespace-nowrap"
            >
              {fileName ? "Replace file" : "Choose file"}
            </button>
            {fileName && (
              <button type="button" onClick={removeFile} className="h-11 sm:h-9 px-3 rounded-lg text-status-error hover:bg-error-container text-label-md whitespace-nowrap">
                Remove file
              </button>
            )}
          </div>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          tabIndex={-1}
          aria-label="Choose a PDF file"
          onChange={(e) => onFileChange(e.target.files?.[0])}
        />
        {shownFileError && (
          <p id="sop-file-error" role="alert" className="text-body-sm text-status-error">
            {shownFileError}
          </p>
        )}
      </div>

      <label className="flex items-center gap-3 min-h-11 cursor-pointer select-none">
        <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="w-5 h-5 rounded border-outline accent-primary-container" />
        <span className="text-body-md text-on-surface">Publish now</span>
      </label>
      <p className="text-body-sm text-on-surface-variant">Startups see published SOPs only.</p>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          Save SOP
        </Button>
      </div>
    </form>
  );
}
