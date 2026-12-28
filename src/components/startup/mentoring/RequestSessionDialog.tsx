"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { AGENDA_MAX, AGENDA_MIN, sendSessionRequest, type MentorSummary } from "@/lib/startup/mentoring";

/**
 * "Request a mentoring session" pop-up (Startup PRD S-15, screen 27): a bottom sheet on phones, a
 * centred pop-up on larger screens. Built on the browser's <dialog>, so Tab stays inside, Esc closes it
 * and focus goes back to where it was.
 *
 * The mentor is FIXED (no drop-down, decided 1 Dec 2026): the pop-up always opens from one mentor's card or
 * profile (`?request=<mentor id>`). There is no date or time to pick: AmpliNxt sets the date, time and link.
 * The agenda needs at least 20 characters (the server checks again and limits it to 400).
 */
export function RequestSessionDialog({ mentor, onClose, onSent }: { mentor: MentorSummary | null; onClose: () => void; onSent: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = mentor !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Nothing to choose, so start on the agenda box (showModal would otherwise focus the close button).
      dialog.querySelector("textarea")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <dialog
      id="modal"
      ref={ref}
      aria-labelledby="modal-h"
      aria-describedby="modal-sub"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose(); // click on the dimmed area
      }}
      className="m-0 p-0 w-full max-w-none h-full max-h-none bg-transparent text-on-surface open:flex items-end sm:items-center justify-center sm:p-6 backdrop:bg-on-surface/50"
    >
      {/* Mounted only while open, so the form starts fresh every time. */}
      {mentor && <RequestForm mentor={mentor} onClose={onClose} onSent={onSent} />}
    </dialog>
  );
}

function RequestForm({ mentor, onClose, onSent }: { mentor: MentorSummary; onClose: () => void; onSent: () => void }) {
  const [agenda, setAgenda] = useState("");
  const [error, setError] = useState(false);
  // True when the request could not be sent (server problem), so the person can try again.
  const [sendFailed, setSendFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = agenda.trim().slice(0, AGENDA_MAX);
    if (text.length < AGENDA_MIN) {
      setError(true);
      return;
    }
    setBusy(true);
    setSendFailed(false);
    try {
      await sendSessionRequest({ mentorId: mentor.id, agenda: text });
      onSent();
    } catch {
      setSendFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative w-full sm:max-w-xl bg-surface-card rounded-t-2xl sm:rounded-xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
      <div className="sm:hidden flex justify-center pt-2" aria-hidden="true">
        <span className="w-12 h-1.5 rounded-full bg-outline-variant/60" />
      </div>
      <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 flex items-start justify-between gap-3 border-b border-border-subtle">
        <div className="min-w-0">
          <h2 id="modal-h" className="text-headline-sm text-text-heading">
            Request a mentoring session
          </h2>
          <p id="modal-sub" className="text-body-sm text-text-caption mt-0.5">
            Tell us the agenda. AmpliNxt reviews every request.
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container flex items-center justify-center shrink-0">
          <Icon name="close" size={20} />
        </button>
      </div>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col min-h-0 flex-1">
        <div className="px-5 sm:px-6 py-5 flex flex-col gap-5 overflow-y-auto overscroll-contain">
          <div>
            <p id="mentor-label" className="text-label-md text-text-heading mb-1.5">
              Mentor
            </p>
            <p aria-labelledby="mentor-label" className="h-11 px-3 rounded-lg bg-surface-container-low text-body-md text-text-heading flex items-center gap-2 min-w-0">
              <Icon name="check_circle" size={20} className="text-status-success shrink-0" />
              <span className="truncate">{`${mentor.name} — ${mentor.title}`}</span>
            </p>
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <label htmlFor="req-agenda" className="text-label-md text-text-heading">
                Agenda{" "}
                <span className="text-status-error" aria-hidden="true">
                  *
                </span>
              </label>
              <span className="text-label-sm text-text-caption" aria-live="polite">{`${agenda.length} / ${AGENDA_MAX}`}</span>
            </div>
            <textarea
              id="req-agenda"
              rows={3}
              maxLength={AGENDA_MAX}
              required
              aria-describedby="agenda-error"
              aria-invalid={error ? true : undefined}
              value={agenda}
              onChange={(event) => {
                setAgenda(event.target.value);
                if (event.target.value.trim().length >= AGENDA_MIN) setError(false);
              }}
              placeholder="What do you want to review or get guidance on?"
              className="w-full p-3 rounded-lg bg-surface-container-low border border-transparent text-body-md outline-hidden focus:bg-surface-card focus:border-primary-container resize-y"
            />
            {error && (
              <p id="agenda-error" className="text-body-sm text-status-error mt-1">
                Please write at least {AGENDA_MIN} characters.
              </p>
            )}
          </div>
          {sendFailed && (
            <p role="alert" className="text-body-sm text-status-error">
              We could not send your request. Please try again.
            </p>
          )}
          {/* No date or time to choose (PRD S-15): AmpliNxt sets the date, time and meeting link. */}
          <p className="p-3.5 rounded-lg bg-surface-container-low flex items-start gap-2.5 text-body-sm text-on-surface-variant">
            <Icon name="info" size={20} className="text-primary-container shrink-0" />
            AmpliNxt will review your request. If accepted, AmpliNxt assigns the mentor to you if they are not already, and shares the date, time and meeting link with you and your mentor.
          </p>
        </div>
        <div className="px-5 sm:px-6 py-4 border-t border-border-subtle bg-surface-card flex items-center justify-end gap-2" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))" }}>
          <button type="button" onClick={onClose} className="h-11 px-5 rounded-lg bg-surface-container-low hover:bg-surface-container text-label-md text-text-heading">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="flex-1 sm:flex-none h-11 px-6 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
          >
            Send request
            <Icon name="send" size={18} />
          </button>
        </div>
      </form>
    </div>
  );
}
