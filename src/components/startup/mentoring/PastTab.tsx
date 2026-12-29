"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { formatDayDate, formatDayMonth } from "@/lib/datetime";
import { FEEDBACK_MAX, submitSessionFeedback, type MentorSummary, type PastMentoringSession, type SessionFeedback } from "@/lib/startup/mentoring";
import { MentorHead } from "./MentorHead";

/**
 * "Past" tab: past sessions (left) and, for the selected one, the rating box (right).
 * Selecting a card opens it: the topic and the notes the mentor shared ("Session notes").
 *
 * Rating (PRD): 1 to 5 stars and a short comment. PRIVACY: only AmpliNxt sees the rating and the
 * comment. The mentor never does (decided 8 Dec 2026). The page says so next to the form.
 */
export function PastTab({ sessions, mentors, feedback }: { sessions: PastMentoringSession[]; mentors: MentorSummary[]; feedback: Record<string, SessionFeedback> }) {
  const [selectedId, setSelectedId] = useState<string | null>(sessions[0]?.id ?? null);
  const selected = sessions.find((s) => s.id === selectedId);
  const mentorOf = (id: string) => mentors.find((m) => m.id === id);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-8 flex flex-col gap-4">
        {sessions.map((session) => {
          const isSelected = session.id === selectedId;
          return (
            <article key={session.id} className={`bg-surface-card rounded-xl border shadow-sm overflow-hidden ${isSelected ? "border-primary-container/40" : "border-border-subtle"}`}>
              {isSelected && <span aria-hidden="true" className="block h-1 bg-linear-to-r from-gradient-start to-gradient-end" />}
              <button
                type="button"
                aria-expanded={isSelected}
                onClick={() => setSelectedId(session.id)}
                className="w-full text-left p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-container-low/40"
              >
                <MentorHead mentor={mentorOf(session.mentorId)} sub={`${formatDayDate(session.at)} · ${session.minutes} mins`} asLink={false} />
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-status-success/10 text-status-success text-label-sm">Completed</span>
                  <Icon name={isSelected ? "expand_less" : "expand_more"} size={22} className="text-text-caption" />
                </div>
              </button>
              {isSelected && (
                <div className="px-5 pb-5 flex flex-col gap-5">
                  <div className="p-4 rounded-xl bg-surface-container-low">
                    <p className="text-label-sm uppercase tracking-wider text-text-caption">Topic</p>
                    <p className="text-title text-text-heading mt-1">{session.topic}</p>
                  </div>
                  <details open className="group">
                    <summary className="cursor-pointer list-none flex items-center justify-between">
                      <span className="text-title text-text-heading flex items-center gap-1.5">
                        <Icon name="notes" size={20} className="text-primary-container" />
                        Session notes
                      </span>
                      <span className="text-body-sm text-text-caption">From your mentor</span>
                    </summary>
                    <p className="mt-2 p-4 rounded-xl bg-surface text-body-md text-on-surface whitespace-pre-line">{session.notes}</p>
                  </details>
                </div>
              )}
            </article>
          );
        })}
      </div>
      <aside className="lg:col-span-4 lg:sticky lg:top-20 flex flex-col gap-4">
        {/* `key` restarts the form when another session is selected. */}
        {selected && <RatingBox key={selected.id} session={selected} mentor={mentorOf(selected.mentorId)} saved={feedback[selected.id]} />}
      </aside>
    </div>
  );
}

function RatingBox({ session, mentor, saved }: { session: PastMentoringSession; mentor: MentorSummary | undefined; saved: SessionFeedback | undefined }) {
  const { showToast } = useToast();
  const router = useRouter();
  const [stars, setStars] = useState(saved?.stars ?? 0);
  const [text, setText] = useState(saved?.text ?? "");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stars) {
      setError(true);
      document.querySelector<HTMLElement>('[role="radiogroup"] button')?.focus();
      return;
    }
    setBusy(true);
    try {
      await submitSessionFeedback(session.id, { stars, text });
      showToast("Thanks. Your feedback was sent to AmpliNxt.");
      router.refresh(); // load the saved rating from the server
    } catch {
      showToast("We could not send your feedback. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5" aria-labelledby="rate-h">
      <div className="flex items-center justify-between gap-2">
        <h2 id="rate-h" className="text-title text-text-heading flex items-center gap-1.5">
          <Icon name="star" size={20} filled className="text-status-warning" />
          Rate this session
        </h2>
        <span className="text-label-md text-status-warning">{stars ? `${stars}.0 / 5` : ""}</span>
      </div>
      <p className="text-body-sm text-text-caption mt-1">{`${session.topic} · with ${mentor?.name ?? "Mentor"}`}</p>
      {/* Privacy note (decided 8 Dec 2026): the startup's rating goes to AmpliNxt (Superadmin) only, never to the mentor. */}
      <p className="mt-2 text-body-sm text-text-caption flex items-start gap-1.5">
        <Icon name="lock" size={16} className="shrink-0" />
        <span>Only AmpliNxt sees your rating and feedback. Your mentor won&apos;t see it.</span>
      </p>
      <form onSubmit={handleSubmit} noValidate className="mt-3 flex flex-col gap-3">
        <div role="radiogroup" aria-label="Rating, 1 to 5 stars" className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={n === stars}
              aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
              onClick={() => {
                setStars(n);
                setError(false);
              }}
              className={`p-0.5 rounded hover:scale-110 transition-transform ${n <= stars ? "text-status-warning" : "text-outline-variant"}`}
            >
              <Icon name="star" size={30} filled={n <= stars} />
            </button>
          ))}
        </div>
        {error && <p className="text-body-sm text-status-error">Choose a rating.</p>}
        <label htmlFor="rate-text" className="text-label-sm uppercase tracking-wider text-text-caption">
          Share your feedback
        </label>
        <textarea
          id="rate-text"
          rows={4}
          maxLength={FEEDBACK_MAX}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="What was most useful? What could be better?"
          className="w-full p-3 rounded-lg bg-surface border border-border-subtle text-body-md outline-hidden focus:border-primary-container focus:ring-1 focus:ring-primary-container resize-y"
        />
        <button type="submit" disabled={busy} className="h-11 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md disabled:opacity-60">
          {saved ? "Update feedback" : "Submit feedback"}
        </button>
        {saved && (
          <p className="text-body-sm text-status-success flex items-center gap-1">
            <Icon name="check_circle" size={16} />
            <span>{`Submitted on ${formatDayMonth(saved.at)}`}</span>
          </p>
        )}
      </form>
    </section>
  );
}
