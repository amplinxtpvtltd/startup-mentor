"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatFileSize } from "@/lib/startup/onboarding";

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/svg+xml"];

export interface LogoPreview {
  /** What the <img> shows: a temporary link made in the browser (never the file's own address). */
  src: string;
  name: string;
  sizeText: string;
}

/**
 * Company logo box (Startup PRD S-07 step 1). Optional. PNG, JPG or SVG, up to 2 MB.
 *
 * Empty: a drop zone that also opens the file picker on click, Enter or Space.
 * Filled: a preview with Change and Remove.
 *
 * The preview is an <img> fed with a temporary link, so scripts inside an SVG can never run.
 * The checks here (type, size) are for quick feedback only; the server repeats them and stores the file privately.
 */
export function LogoUpload({ logo, onChange }: { logo: LogoPreview | null; onChange: (logo: LogoPreview | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const objectUrl = useRef<string | null>(null);

  function take(file: File | undefined) {
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) return setError("Use a PNG, JPG or SVG file.");
    if (file.size > MAX_LOGO_BYTES) return setError("File is larger than 2 MB.");
    setError("");
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); // free the memory of the previous preview
    objectUrl.current = URL.createObjectURL(file);
    onChange({ src: objectUrl.current, name: file.name, sizeText: formatFileSize(file.size) });
  }

  function remove() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    onChange(null);
    requestAnimationFrame(() => zone.current?.focus());
  }

  return (
    <div>
      <span id="logo-label" className="block text-label-md text-on-surface mb-1.5">
        Company logo
      </span>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml"
        className="sr-only"
        aria-labelledby="logo-label"
        onChange={(event) => {
          take(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {logo ? (
        <div className="flex items-center gap-3 p-3 rounded-xl border border-border-subtle bg-surface-card">
          {/* eslint-disable-next-line @next/next/no-img-element -- a temporary browser link, not a site image */}
          <img src={logo.src} alt="Logo preview" className="w-14 h-14 rounded-lg object-contain bg-surface-container-low p-1" />
          <div className="min-w-0 flex-1">
            <p className="text-label-md text-text-heading truncate">{logo.name}</p>
            <p className="text-body-sm text-text-caption">{logo.sizeText}</p>
          </div>
          <button type="button" onClick={() => input.current?.click()} className="text-label-md text-primary-container hover:underline px-2">
            Change
          </button>
          <button type="button" onClick={remove} aria-label="Remove logo" className="w-9 h-9 rounded-lg flex items-center justify-center text-text-caption hover:text-status-error hover:bg-error-container/40">
            <Icon name="delete" size={20} />
          </button>
        </div>
      ) : (
        <div
          ref={zone}
          role="button"
          tabIndex={0}
          aria-describedby="logo-hint"
          onClick={() => input.current?.click()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              input.current?.click();
            }
          }}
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
          className={`flex flex-col items-center justify-center p-6 sm:p-8 rounded-xl bg-surface-container-low hover:bg-[#e6eeff] transition-colors cursor-pointer text-center ${dragging ? "ring-2 ring-primary-container" : ""} ${error ? "outline outline-1 outline-status-error bg-error-container/20" : ""}`}
        >
          <div className="w-12 h-12 rounded-full bg-surface-card flex items-center justify-center shadow-sm text-primary-container mb-2">
            <Icon name="cloud_upload" size={26} />
          </div>
          <p className="text-title text-on-surface">
            <span className="text-primary-container">Upload logo</span>
            <span className="hidden sm:inline"> or drag &amp; drop</span>
          </p>
          <p id="logo-hint" className="text-body-sm text-text-caption mt-1">
            PNG, JPG or SVG, max 2 MB · square works best
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-body-sm text-status-error mt-1.5">
          {error}
        </p>
      )}
    </div>
  );
}
