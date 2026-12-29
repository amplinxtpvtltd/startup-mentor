"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { currentTime } from "@/lib/datetime";
import { formatClock, formatShortGb } from "@/lib/mentor/format";
import { MAX_FEEDBACK, saveSessionFeedback, type SessionFeedback } from "@/lib/mentor/notes";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** Read-only stars (filled up to `n`) with a text alternative for screen readers. */
function StarRow({ n, size }: { n: number; size: number }) {
  return (
    <span role="img" aria-label={`${n} out of 5 · ${LABELS[n]}`} className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} filled={i <= n} className={i <= n ? "text-status-warning" : "text-outline-variant"} />
      ))}
    </span>
  );
}

/**
 * The mentor's rating of the startup for one session (Mentor PRD M-23): 1 to 5 stars and an optional comment.
 * Only AmpliNxt sees it (never the startup), and the startup's rating of the session is not shown here either.
 * It can be changed until the association with AmpliNxt ends (`readOnly`).
 */
export function FeedbackCard({ sessionId, readOnly, startupName, initial }: { sessionId: string; readOnly: boolean; startupName: string; initial: SessionFeedback | null }) {
  const { showToast } = useToast();
  const [mine, setMine] = useState<SessionFeedback | null>(initial);
  const [editing, setEditing] = useState(initial === null);
  const [rate, setRate] = useState(initial?.rating ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [saving, setSaving] = useState(false);
  const [starError, setStarError] = useState(false);
  const stars = useRef<Array<HTMLButtonElement | null>>([]);
  const editButton = useRef<HTMLButtonElement>(null);

  /** Picks a rating and moves focus to that star (keyboard users stay in the group). */
  function choose(n: number) {
    setRate(n);
    setStarError(false);
    requestAnimationFrame(() => stars.current[n - 1]?.focus());
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, n: number) {
    const step = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    choose(Math.min(5, Math.max(1, (rate || n) + step)));
  }

  function startEdit() {
    setRate(mine?.rating ?? 0);
    setComment(mine?.comment ?? "");
    setStarError(false);
    setEditing(true);
    // Focus the chosen star (the one that is in the Tab order).
    requestAnimationFrame(() => stars.current.find((button) => button?.tabIndex === 0)?.focus());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rate) {
      setStarError(true);
      stars.current.find((button) => button?.tabIndex === 0)?.focus();
      return;
    }
    const entry: SessionFeedback = { rating: rate, comment: comment.trim().slice(0, MAX_FEEDBACK), at: currentTime() };
    setSaving(true);
    try {
      await saveSessionFeedback(sessionId, entry);
    } catch {
      showToast("Couldn’t save your rating. Try again.", "error");
      return;
    } finally {
      setSaving(false);
    }
    setMine(entry);
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
    showToast("Rating saved. AmpliNxt can see it.");
  }

  return (
    <section className="mt-5 bg-surface-card rounded-xl shadow-sm p-4 lg:p-6" aria-labelledby="fb-h">
      <div className="flex items-center gap-2 mb-4">
        <Icon name="star_rate" size={22} className="text-primary-container" />
        <h2 id="fb-h" className="text-headline-sm text-text-heading">
          Feedback
        </h2>
      </div>
      <div className="max-w-2xl">
        <div className="rounded-xl border border-border-subtle p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 id="my-h" className="text-label-md text-text-heading">
              Your rating of <span>{startupName}</span>
            </h3>
            <span className="inline-flex items-center gap-1 text-body-sm text-text-caption">
              <Icon name="lock" size={14} />
              Seen by AmpliNxt only
            </span>
          </div>
          <p className="mt-1 text-body-sm text-text-caption">
            Only AmpliNxt sees your rating and comment. <span>{startupName}</span> won&apos;t see it.
          </p>

          {editing || !mine ? (
            <form onSubmit={handleSubmit} noValidate className="mt-3">
              <div role="radiogroup" aria-labelledby="my-h" aria-describedby="stars-err" className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    ref={(element) => {
                      stars.current[n - 1] = element;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={n === rate}
                    aria-label={`${n} star${n === 1 ? "" : "s"} · ${LABELS[n]}`}
                    tabIndex={(rate ? n === rate : n === 1) ? 0 : -1}
                    onClick={() => choose(n)}
                    onKeyDown={(event) => handleKey(event, n)}
                    className="w-11 h-11 rounded-lg flex items-center justify-center hover:bg-surface-container-low focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-container/40"
                  >
                    <Icon name="star" size={30} filled={n <= rate} className={n <= rate ? "text-status-warning" : "text-outline-variant"} />
                  </button>
                ))}
              </div>
              <p className="mt-1 text-body-sm text-text-caption min-h-[16px]">{rate ? LABELS[rate] : ""}</p>
              {starError && (
                <p id="stars-err" className="mt-1 text-body-sm text-status-error flex items-center gap-1">
                  <Icon name="error" size={15} />
                  <span>Choose a rating from 1 to 5.</span>
                </p>
              )}
              <label htmlFor="fb-comment" className="block mt-3 text-label-md text-text-heading mb-1.5">
                Comment <span className="text-text-caption font-normal">(optional)</span>
              </label>
              <textarea
                id="fb-comment"
                rows={3}
                maxLength={MAX_FEEDBACK}
                aria-describedby="fb-count"
                placeholder="How prepared was the startup? What should they improve?"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-lg border border-border-subtle bg-surface-card px-3 py-2.5 text-body-md text-on-surface placeholder:text-text-caption focus:outline-hidden focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container resize-none"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <span id="fb-count" className="text-body-sm text-text-caption tabular-nums">{`${comment.length} / ${MAX_FEEDBACK}`}</span>
                <div className="flex items-center gap-2">
                  {mine && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(false);
                        requestAnimationFrame(() => editButton.current?.focus());
                      }}
                      className="h-10 px-4 rounded-lg text-on-surface-variant text-label-md hover:bg-surface-container-low"
                    >
                      Cancel
                    </button>
                  )}
                  <button type="submit" disabled={saving} className="disabled:opacity-60 h-10 px-4 rounded-lg bg-primary-container text-on-primary text-label-md hover:bg-primary-hover">
                    Save rating
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="mt-3">
              <div className="flex items-center gap-0.5">
                <StarRow n={mine.rating} size={22} />
                <span className="ml-2 text-label-md text-text-heading">{LABELS[mine.rating]}</span>
              </div>
              {mine.comment && <p className="mt-2 text-body-md text-on-surface break-words">{mine.comment}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-body-sm text-text-caption">{mine.at ? `Rated ${formatShortGb(mine.at)}, ${formatClock(mine.at)} IST` : ""}</span>
                {!readOnly && (
                <button ref={editButton} type="button" onClick={startEdit} className="h-10 px-4 rounded-lg bg-surface-container-low text-primary-container text-label-md hover:bg-surface-container-high inline-flex items-center gap-1.5">
                  <Icon name="edit" size={18} />
                  <span>Edit rating</span>
                </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
