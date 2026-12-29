"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatClock, formatDayGb } from "@/lib/mentor/format";
import type { MentorSession, MentorStartup } from "@/lib/mentor/types";
import { REQUEST_NOTE_MAX, REQUEST_REASONS, type RequestType } from "@/lib/mentor/sessionRequests";

export interface RequestTarget {
  session: MentorSession;
  startup: MentorStartup;
  type: RequestType;
}

/**
 * "Request a new time" / "Request cancellation" pop-up (Mentor PRD M-19): a bottom sheet on phones,
 * a centred card on larger screens. Built on the browser's <dialog>, so Tab stays inside, Esc closes it
 * and focus returns to the menu button.
 *
 * The reason must be one of the listed ones; a note is required when the reason is "Other".
 * The startup never sees this directly: AmpliNxt decides and tells them (PRD §3.1).
 */
export function SessionRequestSheet({ target, onClose, onSend }: { target: RequestTarget | null; onClose: () => void; onSend: (target: RequestTarget, reason: string, note: string) => Promise<void> }) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = target !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector("select")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="req-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose(); // click on the dimmed area
      }}
      className="m-0 p-0 w-full max-w-none h-full max-h-none bg-transparent text-on-surface open:flex items-end sm:items-center justify-center sm:p-4 backdrop:bg-on-surface/40"
    >
      {/* Mounted only while open, so the form starts empty every time. */}
      {target && <RequestForm target={target} onClose={onClose} onSend={onSend} />}
    </dialog>
  );
}

function RequestForm({ target, onClose, onSend }: { target: RequestTarget; onClose: () => void; onSend: SessionRequestSheetSend }) {
  const { session, startup, type } = target;
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({ reason: false, note: false });
  const [sending, setSending] = useState(false);
  const reasonField = useRef<HTMLSelectElement>(null);
  const noteField = useRef<HTMLTextAreaElement>(null);
  const other = reason === "Other";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanNote = note.trim().slice(0, REQUEST_NOTE_MAX);
    const badReason = !REQUEST_REASONS[type].includes(reason); // only a listed reason is accepted
    const badNote = reason === "Other" && !cleanNote;
    setErrors({ reason: badReason, note: badNote });
    if (badReason) return reasonField.current?.focus();
    if (badNote) return noteField.current?.focus();
    setSending(true);
    await onSend(target, reason, cleanNote);
    setSending(false); // the pop-up may stay open after a failed send
  }

  return (
    <form
      role="document"
      onSubmit={handleSubmit}
      noValidate
      className="relative w-full sm:max-w-md max-h-[90vh] overflow-y-auto bg-surface-card rounded-t-2xl sm:rounded-xl shadow-2xl outline-hidden"
    >
      <div className="px-5 pt-4 pb-3 border-b border-border-subtle flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="req-title" className="text-title text-text-heading">
            {type === "cancel" ? "Request cancellation" : "Request a new time"}
          </h2>
          <p className="text-body-sm text-text-caption mt-0.5">{`${startup.name} · ${session.topic} · ${formatDayGb(session.start)}, ${formatClock(session.start)} IST`}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 -mr-2 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low shrink-0">
          <Icon name="close" size={22} />
        </button>
      </div>
      <div className="p-5 space-y-4">
        <div>
          <label htmlFor="req-reason" className="block text-label-md text-text-heading mb-1.5">
            Reason <span className="text-status-error" aria-hidden="true">*</span>
          </label>
          <select
            ref={reasonField}
            id="req-reason"
            required
            aria-describedby="req-reason-err"
            aria-invalid={errors.reason}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (e.target.value) setErrors((current) => ({ ...current, reason: false }));
            }}
            className={`w-full h-11 px-3 rounded-lg bg-surface-card border text-body-md text-on-surface focus:outline-hidden focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container ${errors.reason ? "border-status-error" : "border-border-subtle"}`}
          >
            <option value="">Choose a reason</option>
            {REQUEST_REASONS[type].map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          {errors.reason && (
            <p id="req-reason-err" className="mt-1 text-body-sm text-status-error flex items-center gap-1">
              <Icon name="error" size={15} />
              <span>Choose a reason.</span>
            </p>
          )}
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="req-note" className="text-label-md text-text-heading">
              Note for AmpliNxt <span className="text-text-caption font-normal">{other ? "(required)" : "(optional)"}</span>
            </label>
            <span className="text-body-sm text-text-caption" aria-live="polite">{`${note.length} / ${REQUEST_NOTE_MAX}`}</span>
          </div>
          <textarea
            ref={noteField}
            id="req-note"
            rows={3}
            maxLength={REQUEST_NOTE_MAX}
            required={other}
            aria-describedby="req-note-err"
            aria-invalid={errors.note}
            placeholder={type === "cancel" ? "Anything AmpliNxt should know" : "Days and times that suit you better"}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              if (e.target.value.trim()) setErrors((current) => ({ ...current, note: false }));
            }}
            className={`w-full px-3 py-2 rounded-lg bg-surface-card border text-body-md text-on-surface placeholder:text-text-caption focus:outline-hidden focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container ${errors.note ? "border-status-error" : "border-border-subtle"}`}
          />
          {errors.note && (
            <p id="req-note-err" className="mt-1 text-body-sm text-status-error flex items-center gap-1">
              <Icon name="error" size={15} />
              <span>Add a short note when you choose &quot;Other&quot;.</span>
            </p>
          )}
        </div>
        <p className="px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
          <Icon name="info" size={16} className="text-secondary shrink-0" />
          <span>AmpliNxt reviews your request and lets the startup know. The session stays booked until AmpliNxt changes it.</span>
        </p>
      </div>
      <div className="px-5 pb-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <button type="button" onClick={onClose} className="h-11 sm:h-10 px-5 rounded-lg bg-surface-container-low text-on-surface-variant text-label-md hover:bg-surface-container-high">
          Cancel
        </button>
        <button type="submit" disabled={sending} className="h-11 sm:h-10 px-5 rounded-lg bg-primary-container text-on-primary text-label-md shadow-sm hover:bg-primary-hover inline-flex items-center justify-center gap-1.5 disabled:opacity-60">
          <Icon name="send" size={18} />
          <span>Send to AmpliNxt</span>
        </button>
      </div>
    </form>
  );
}

type SessionRequestSheetSend = (target: RequestTarget, reason: string, note: string) => Promise<void>;
