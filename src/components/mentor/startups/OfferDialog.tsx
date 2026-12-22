"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import type { DirectoryStartup } from "@/lib/mentor/types";

const NOTE_MIN = 30;
const NOTE_MAX = 500;
const FOCUS_MAX = 3;

/** Extra focus areas offered after the startup's own "help needed" areas. */
const EXTRA_FOCUS = ["Go-to-market", "Pilot projects", "Pricing", "Operations", "Fundraising"];

/**
 * "Offer to mentor" pop-up (Mentor PRD M-29): a bottom sheet on phones, a centred card from 768px.
 * Built on the browser's <dialog>, so Tab stays inside, Esc closes it and focus returns to the button.
 *
 * The offer goes to AmpliNxt, never to the startup. Checks: a note of 30 to 500 characters and 1 to 3
 * focus areas. The server checks again (PRODUCTION).
 */
export function OfferDialog({ startup, open, onClose, onSend }: { startup: DirectoryStartup; open: boolean; onClose: () => void; onSend: (focus: string[], note: string) => Promise<void> }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector("textarea")?.focus();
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
      aria-labelledby="od-title"
      aria-describedby="od-sub"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose(); // click on the dimmed area
      }}
      className="m-0 p-0 w-full max-w-none h-full max-h-none bg-transparent text-on-surface open:flex items-end md:items-center justify-center md:p-4 backdrop:bg-on-surface/50"
    >
      {/* Mounted only while open, so the form starts fresh every time. */}
      {open && <OfferForm startup={startup} onClose={onClose} onSend={onSend} />}
    </dialog>
  );
}

function OfferForm({ startup, onClose, onSend }: { startup: DirectoryStartup; onClose: () => void; onSend: (focus: string[], note: string) => Promise<void> }) {
  const focusOptions = [...startup.help, ...EXTRA_FOCUS].filter((value, index, all) => all.indexOf(value) === index);
  const [note, setNote] = useState("");
  const [chosen, setChosen] = useState<string[]>(() => startup.help.slice(0, FOCUS_MAX)); // start with the startup's own help areas ticked
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const summary = useRef<HTMLDivElement>(null);

  const noteBad = note.trim().length < NOTE_MIN;
  const focusBad = chosen.length < 1;
  const badCount = (noteBad ? 1 : 0) + (focusBad ? 1 : 0);
  const showNoteError = tried && noteBad;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (badCount) {
      requestAnimationFrame(() => summary.current?.focus());
      return;
    }
    setSending(true);
    await onSend(chosen.slice(0, FOCUS_MAX), note.trim().slice(0, NOTE_MAX));
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="relative w-full md:max-w-[560px] max-h-[90vh] flex flex-col bg-surface-card rounded-t-2xl md:rounded-xl shadow-2xl"
    >
      <div className="md:hidden w-10 h-1 bg-outline-variant rounded-full mx-auto mt-3" aria-hidden="true" />
      <div className="px-4 md:px-6 pt-3 md:pt-6 pb-4 flex items-start justify-between gap-3 border-b border-border-subtle">
        <div>
          <h2 id="od-title" className="text-headline-sm text-text-heading">{`Offer to mentor ${startup.name}`}</h2>
          <p id="od-sub" className="text-body-sm text-text-caption mt-1">Your offer goes to AmpliNxt, not to the startup.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 -mr-2 -mt-1 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low shrink-0">
          <Icon name="close" size={24} />
        </button>
      </div>

      <div className="px-4 md:px-6 py-5 space-y-5 overflow-y-auto flex-1">
        {/* Error summary: focused after a failed Send so screen readers hear it */}
        {tried && badCount > 0 && (
          <div ref={summary} tabIndex={-1} role="alert" className="bg-error-container text-status-error rounded-lg px-4 py-3 flex items-center gap-2.5 text-label-md outline-hidden">
            <Icon name="error" size={24} className="shrink-0" />
            <span>{badCount === 1 ? "Fix 1 field to send your offer." : `Fix ${badCount} fields to send your offer.`}</span>
          </div>
        )}

        <div>
          <label htmlFor="od-note" className="block text-label-md text-text-heading mb-1.5">
            Why are you a good fit? <span className="text-status-error" aria-hidden="true">*</span>
          </label>
          <textarea
            id="od-note"
            rows={4}
            maxLength={NOTE_MAX}
            aria-describedby="od-note-help od-note-err"
            aria-invalid={showNoteError ? true : undefined}
            placeholder="Your experience that fits this startup, and how you would help."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`w-full rounded-lg border bg-surface-card px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-text-caption focus:outline-hidden focus:ring-2 focus:ring-primary-container/20 focus:border-primary-container resize-none ${showNoteError ? "border-2 border-status-error" : "border-outline-variant"}`}
          />
          <div className="flex items-start justify-between gap-3 mt-1.5">
            {showNoteError ? (
              <p id="od-note-err" className="text-body-sm text-status-error flex items-center gap-1">
                <Icon name="error" size={16} />
                <span>Write at least 30 characters.</span>
              </p>
            ) : (
              <p id="od-note-help" className="text-body-sm text-text-caption">30 to 500 characters.</p>
            )}
            <span className={`text-body-sm shrink-0 ${showNoteError ? "text-status-error" : "text-text-caption"}`} aria-live="polite">{`${note.length} / ${NOTE_MAX}`}</span>
          </div>
        </div>

        <fieldset aria-describedby="od-focus-help od-focus-err">
          <div className="flex items-baseline justify-between mb-2">
            <legend className="text-label-md text-text-heading">
              Focus areas <span className="text-status-error" aria-hidden="true">*</span>
            </legend>
            <span id="od-focus-help" className="text-body-sm text-text-caption">Choose 1 to 3.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {focusOptions.map((value) => {
              const on = chosen.includes(value);
              const atMax = !on && chosen.length >= FOCUS_MAX; // 3 chosen: the rest are disabled until one is removed
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={on}
                  disabled={atMax}
                  onClick={() => setChosen(on ? chosen.filter((x) => x !== value) : [...chosen, value])}
                  className={`px-3.5 py-2 rounded-full text-label-md border transition-colors ${
                    on ? "bg-primary-container border-primary-container text-on-primary" : atMax ? "bg-surface-card border-border-subtle text-text-caption cursor-not-allowed" : "bg-surface-card border-outline-variant text-on-surface-variant hover:bg-surface-container-low"
                  }`}
                >
                  {value}
                </button>
              );
            })}
          </div>
          {tried && focusBad && (
            <p id="od-focus-err" className="mt-2 text-body-sm text-status-error flex items-center gap-1">
              <Icon name="error" size={16} />
              <span>Choose at least 1 focus area.</span>
            </p>
          )}
        </fieldset>

        <p className="bg-surface-container-low rounded-lg p-3.5 flex items-start gap-3 text-body-sm text-on-surface">
          <Icon name="info" size={20} className="text-primary-container shrink-0" />
          <span>AmpliNxt will review your offer. If it assigns this startup to you, it appears in Startup Requests.</span>
        </p>
      </div>

      <div className="px-4 md:px-6 py-3.5 md:py-4 border-t border-border-subtle flex flex-col-reverse md:flex-row md:justify-end gap-2 md:gap-3" style={{ paddingBottom: "max(0.875rem, env(safe-area-inset-bottom, 0px))" }}>
        <button type="button" onClick={onClose} className="h-11 md:h-10 px-4 rounded-lg text-label-md text-primary-container hover:bg-surface-container-low">
          Cancel
        </button>
        <button type="submit" disabled={sending} className="h-11 md:h-10 px-5 rounded-lg bg-primary-container text-on-primary text-label-md hover:bg-primary-hover disabled:opacity-60">
          Send offer
        </button>
      </div>
    </form>
  );
}
