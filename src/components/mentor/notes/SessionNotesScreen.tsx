"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { currentTime, MINUTE } from "@/lib/datetime";
import type { SessionDetail } from "@/lib/mentor/api";
import { formatClock, formatDayGb, formatShortGb } from "@/lib/mentor/format";
import { MAX_NOTES, saveSessionNotes } from "@/lib/mentor/notes";
import { clearDraft, readDraft, writeDraft, type NotesDraft } from "@/lib/mentor/notesDraft";
import { appendNotes, cleanNotesHtml, notesText, parseNotes } from "@/lib/mentor/notesHtml";
import { mentorRoutes } from "@/lib/portal/routes";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: notes and ratings the demo mentor saved in this browser.
import { mergeSavedFeedback, mergeSavedNotes } from "@/demo/mentor/mentorStore";
import { FeedbackCard } from "./FeedbackCard";
import { NotesView } from "./NotesView";

/** A full-page message: unknown session, cancelled, or not ended yet. */
function Message({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <section className="bg-surface-card rounded-xl shadow-sm px-6 py-12 flex flex-col items-center text-center">
      <span className="w-14 h-14 rounded-full bg-surface-container-low text-secondary flex items-center justify-center mb-3">
        <Icon name={icon} size={28} />
      </span>
      <h1 className="text-title text-text-heading">{title}</h1>
      <p className="text-body-md text-text-caption mt-1 max-w-md">{text}</p>
      <Link href={mentorRoutes.sessions} className="mt-4 h-10 px-4 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center hover:bg-primary-hover">
        Back to sessions
      </Link>
    </section>
  );
}

/** The page frame: padding and the "Sessions" link back to the Past tab. */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-5 lg:pt-6 pb-24 md:pb-12">
      <Link href={`${mentorRoutes.sessions}?tab=past`} className="inline-flex items-center gap-1 text-label-md text-on-surface-variant hover:text-primary-container mb-4">
        <Icon name="arrow_back" size={18} />
        <span>Sessions</span>
      </Link>
      {children}
    </div>
  );
}

/**
 * Session notes (Mentor PRD M-20 / M-23): the notes the mentor writes after a session, shared with the
 * startup, and the mentor's private rating of the startup. Notes can only be added once the session has ended.
 */
export function SessionNotesScreen({ detail, demoFailFirstSave = false }: { detail: SessionDetail; demoFailFirstSave?: boolean }) {
  const mounted = useMounted();
  // The notes and the rating of the demo mentor live in this browser, so the screen draws after the page has loaded.
  if (!mounted) return <Frame>{null}</Frame>;
  return <LoadedScreen detail={detail} demoFailFirstSave={demoFailFirstSave} />;
}

function LoadedScreen({ detail, demoFailFirstSave }: { detail: SessionDetail; demoFailFirstSave: boolean }) {
  const { startup, assignmentId } = detail;
  const sid = detail.session.id;
  // PROTOTYPE ONLY – remove before release: apply the notes and the rating this browser saved.
  const [session, setSession] = useState(() => mergeSavedFeedback(mergeSavedNotes([detail.session])[0] ?? detail.session));
  const endsAt = session.start + session.minutes * MINUTE;

  if (session.cancelled) return <Frame><Message icon="event_busy" title="This session was cancelled" text={session.cancelled.reason} /></Frame>;
  if (endsAt > detail.now) {
    return (
      <Frame>
        <Message icon="schedule" title="You can add notes after the session" text={`${startup.name} · ${session.topic} ends ${formatDayGb(session.start)} at ${formatClock(endsAt)} IST.`} />
      </Frame>
    );
  }

  const done = !!session.notes;
  return (
    <Frame>
      {/* Session header: startup, topic, date / time, status */}
      <section className="bg-surface-card rounded-xl shadow-sm p-4 lg:p-6 mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 lg:gap-4 min-w-0">
          <span className="w-12 h-12 lg:w-14 lg:h-14 rounded-xl bg-primary-container text-on-primary text-title flex items-center justify-center shrink-0">{startup.initials}</span>
          <div className="min-w-0">
            <h1 className="text-headline-sm lg:text-headline-md text-text-heading">
              {assignmentId ? (
                <Link href={mentorRoutes.request(assignmentId)} className="hover:text-primary-container hover:underline">
                  {startup.name}
                </Link>
              ) : (
                <span>{startup.name}</span>
              )}
            </h1>
            <p className="text-body-sm text-text-caption mt-0.5">{`${startup.category} · ${startup.stage}`}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-body-md">
              <span className="inline-flex items-center gap-1 text-on-surface font-semibold">
                <Icon name="topic" size={18} className="text-primary-container" />
                <span>{session.topic}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-on-surface-variant">
                <Icon name="calendar_today" size={18} />
                <span>{`${formatDayGb(session.start)} · ${formatClock(session.start)} IST · ${session.minutes} min`}</span>
              </span>
            </div>
          </div>
        </div>
        <span className={`self-start lg:self-center inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm whitespace-nowrap ${done ? "bg-success-container text-status-success" : "bg-warning-container text-status-warning"}`}>
          <Icon name={done ? "check_circle" : "edit_note"} size={16} filled />
          <span>{done ? "Notes added" : "Notes needed"}</span>
        </span>
      </section>

      <NotesSection
        sessionId={sid}
        startupName={startup.name}
        saved={{ notes: !!session.notes, html: session.notesHtml ?? "", savedAt: session.notesSavedAt }}
        demoHtml={session.demoDraft?.html}
        demoFailFirstSave={demoFailFirstSave}
        onSaved={(html, savedAt) => setSession((current) => ({ ...current, notes: true, notesHtml: html, notesSavedAt: savedAt }))}
      >
        {/* The feedback card sits between the notes and the sticky save bar. */}
        <FeedbackCard sessionId={sid} startupName={startup.name} initial={session.mentorFeedback ?? null} />
      </NotesSection>
    </Frame>
  );
}

type Mode = "edit" | "read";
type Format = "bold" | "italic" | "insertUnorderedList" | "insertOrderedList";

const TOOLS: Array<{ cmd: Format; label: string; icon: string }> = [
  { cmd: "bold", label: "Bold", icon: "format_bold" },
  { cmd: "italic", label: "Italic", icon: "format_italic" },
  { cmd: "insertUnorderedList", label: "Bulleted list", icon: "format_list_bulleted" },
  { cmd: "insertOrderedList", label: "Numbered list", icon: "format_list_numbered" },
];

/**
 * The notes box: a small rich-text editor (bold, italic, lists) or, once saved, the read view.
 * What is typed is rebuilt through `cleanNotesHtml` before it is stored, so only the allowed tags are kept.
 * Drafts are kept on this device while typing, so a reload or a lost connection loses nothing.
 */
function NotesSection({
  sessionId,
  startupName,
  saved,
  demoHtml,
  demoFailFirstSave,
  onSaved,
  children,
}: {
  sessionId: string;
  startupName: string;
  saved: { notes: boolean; html: string; savedAt?: number };
  demoHtml?: string;
  demoFailFirstSave: boolean;
  onSaved: (html: string, savedAt: number) => void;
  children: React.ReactNode;
}) {
  const { showToast } = useToast();
  const editor = useRef<HTMLDivElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const failNext = useRef(demoFailFirstSave); // PROTOTYPE ONLY – remove before release: ?demo=savefail makes the first save fail
  const focusEditor = useRef(false);
  const focusEdit = useRef(false);

  // Start from the saved draft; PROTOTYPE ONLY – remove before release: with no draft and no saved notes, the demo notes fill the editor.
  const [initial] = useState(() => {
    let draft: NotesDraft | null = readDraft(sessionId);
    let demoFilled = false;
    if (!draft && !saved.notes && demoHtml) {
      draft = { html: demoHtml, at: Date.now() };
      demoFilled = true;
    }
    return { draft, demoFilled };
  });
  const [draft, setDraft] = useState<NotesDraft | null>(initial.draft);
  const [mode, setMode] = useState<Mode>(saved.notes && !initial.draft ? "read" : "edit");
  // What the editor is filled with when edit mode opens (the key makes the same text load again after Discard).
  const [seed, setSeed] = useState({ html: initial.draft ? initial.draft.html : saved.html, key: 0 });
  const [count, setCount] = useState(() => notesText(parseNotes(initial.draft ? initial.draft.html : saved.html)).trim().length);
  const [error, setError] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftLabel, setDraftLabel] = useState<{ text: string; ok: boolean }>(() =>
    initial.draft && initial.demoFilled
      ? { text: "Demo notes filled in · edit them or save", ok: false }
      : initial.draft
        ? { text: `Unsaved draft restored · ${formatClock(initial.draft.at)}`, ok: true }
        : { text: saved.notes ? "Editing saved notes" : "Not saved yet", ok: false },
  );
  const [pressed, setPressed] = useState<Record<Format, boolean>>({ bold: false, italic: false, insertUnorderedList: false, insertOrderedList: false });

  // Fill the editor when edit mode opens. New lines become <p> (not <div>), so typed text is always inside a block.
  useEffect(() => {
    if (mode !== "edit" || !editor.current) return;
    editor.current.replaceChildren();
    appendNotes(editor.current, parseNotes(seed.html));
    try {
      document.execCommand("defaultParagraphSeparator", false, "p");
    } catch {
      /* older browsers: <div> is cleaned to <p> anyway */
    }
    if (focusEditor.current) {
      focusEditor.current = false;
      editor.current.focus();
    }
  }, [mode, seed]);

  // After a mode change, put focus where the mentor expects it.
  useEffect(() => {
    if (mode === "read" && focusEdit.current) {
      focusEdit.current = false;
      editButton.current?.focus();
    }
  }, [mode]);

  // Toolbar buttons show "pressed" while the cursor is in bold, italic or a list.
  useEffect(() => {
    if (mode !== "edit") return;
    const update = () => {
      const active = document.activeElement === editor.current;
      const next = { bold: false, italic: false, insertUnorderedList: false, insertOrderedList: false };
      for (const tool of TOOLS) {
        try {
          next[tool.cmd] = active && document.queryCommandState(tool.cmd);
        } catch {
          next[tool.cmd] = false;
        }
      }
      setPressed((current) => (TOOLS.every((tool) => current[tool.cmd] === next[tool.cmd]) ? current : next));
    };
    document.addEventListener("selectionchange", update);
    return () => document.removeEventListener("selectionchange", update);
  }, [mode]);

  // Never leave a draft timer running after leaving the page.
  useEffect(() => () => clearTimeout(draftTimer.current), []);

  /** Plain text typed so far (what the 2,000-character limit counts). */
  const typedLength = () => (editor.current?.textContent ?? "").replace(/ /g, " ").trim().length;

  /** Keeps what is typed on this device and says so under the box. */
  function saveDraft() {
    if (!editor.current) return;
    const at = currentTime();
    const ok = writeDraft(sessionId, { html: cleanNotesHtml(editor.current.innerHTML), at });
    setDraftLabel(ok ? { text: `Draft saved on this device · ${formatClock(at)}`, ok: true } : { text: "Draft could not be saved on this device", ok: false });
  }

  function handleInput() {
    const n = typedLength();
    setCount(n);
    if (n > MAX_NOTES) setError(`Notes are too long. Keep them under ${MAX_NOTES} characters.`);
    else if (error && n > 0) setError("");
    clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(saveDraft, 600); // the draft is kept shortly after typing stops
  }

  function applyFormat(cmd: Format) {
    // Focus only when the editor is not focused yet: focusing again would move the cursor to the start.
    if (document.activeElement !== editor.current) editor.current?.focus();
    // execCommand is deprecated but works in every browser. PRODUCTION: swap in the team's chosen rich-text editor and keep the same allowed tags on the server.
    document.execCommand(cmd, false);
    handleInput();
  }

  function enterEdit(fromDraft: boolean, focus: boolean) {
    // Start from the draft if there is one, else the saved notes, else empty.
    const html = fromDraft && draft ? draft.html : saved.html;
    focusEditor.current = focus;
    setSeed((current) => ({ html, key: current.key + 1 }));
    setCount(notesText(parseNotes(html)).trim().length);
    setError("");
    setSaveFailed(false);
    setDraftLabel(saved.notes ? { text: "Editing saved notes", ok: false } : { text: "Not saved yet", ok: false });
    setMode("edit");
  }

  function discard() {
    clearTimeout(draftTimer.current);
    clearDraft(sessionId);
    setDraft(null);
    focusEdit.current = true;
    setMode("read");
  }

  /** Checks the notes, saves them, marks the session "Notes added" and tells the mentor. */
  async function save() {
    const n = typedLength();
    if (!n) {
      setError("Add a few lines about the session before saving.");
      editor.current?.focus();
      return;
    }
    if (n > MAX_NOTES) {
      setError(`Notes are too long. Keep them under ${MAX_NOTES} characters.`);
      editor.current?.focus();
      return;
    }
    const html = cleanNotesHtml(editor.current?.innerHTML ?? "");
    clearTimeout(draftTimer.current);
    setSaving(true);
    try {
      // PROTOTYPE ONLY – remove before release: ?demo=savefail makes the first save fail so the error state (screen 20a) can be seen.
      if (failNext.current) {
        failNext.current = false;
        throw new Error("demo save failure");
      }
      const savedAt = await saveSessionNotes(sessionId, html);
      setSaveFailed(false);
      clearDraft(sessionId);
      setDraft(null);
      onSaved(html, savedAt);
      focusEdit.current = true;
      setMode("read");
      showToast(`Notes saved and shared with ${startupName}.`);
    } catch {
      // Save did not go through: keep the draft on this device and show the banner with Retry.
      setSaveFailed(true);
      saveDraft();
      setDraftLabel({ text: "Not saved · your draft is kept on this device", ok: false });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className="bg-surface-card rounded-xl shadow-sm p-4 lg:p-6" aria-labelledby="notes-h">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Icon name="edit_note" size={22} className="text-primary-container" />
            <h2 id="notes-h" className="text-headline-sm text-text-heading">
              Session notes
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-low text-secondary text-label-sm">
            <Icon name="visibility" size={14} />
            <span>{`Shared with ${startupName}`}</span>
          </span>
        </div>

        {mode === "edit" ? (
          <div>
            <div className={`rounded-xl border overflow-hidden focus-within:ring-2 focus-within:ring-primary-container/30 focus-within:border-primary-container ${error ? "border-status-error" : "border-border-subtle"}`}>
              <div role="toolbar" aria-label="Text format" aria-controls="editor" className="flex items-center gap-1 px-2 py-1.5 bg-surface-container-low border-b border-border-subtle">
                {TOOLS.map((tool, index) => (
                  <span key={tool.cmd} className="contents">
                    {index === 2 && <span className="w-px h-5 bg-outline-variant/60 mx-1" aria-hidden="true" />}
                    <button
                      type="button"
                      aria-label={tool.label}
                      aria-pressed={pressed[tool.cmd]}
                      onMouseDown={(event) => event.preventDefault()} // keep the text selection in the editor
                      onClick={() => applyFormat(tool.cmd)}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center hover:bg-surface-container-high ${pressed[tool.cmd] ? "bg-surface-container-high text-primary-container" : "text-on-surface-variant"}`}
                    >
                      <Icon name={tool.icon} size={20} />
                    </button>
                  </span>
                ))}
              </div>
              <div
                ref={editor}
                id="editor"
                className="notes notes-editor min-h-[200px] lg:min-h-[260px] p-4 text-body-md text-on-surface leading-relaxed focus:outline-hidden"
                contentEditable
                role="textbox"
                aria-multiline="true"
                aria-labelledby="notes-h"
                aria-describedby="notes-err notes-help"
                aria-invalid={error ? true : undefined}
                data-placeholder="What did you discuss? What should the startup do next?"
                onInput={handleInput}
                onPaste={(event) => {
                  // Paste as plain text, so no outside formatting, links or images come in.
                  event.preventDefault();
                  document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
                }}
                onDrop={(event) => event.preventDefault()} // no dropped files or HTML
              />
            </div>
            {error && (
              <p id="notes-err" className="mt-1.5 text-body-sm text-status-error flex items-center gap-1">
                <Icon name="error" size={15} />
                <span>{error}</span>
              </p>
            )}
            <div className="mt-2 flex items-center justify-between gap-3">
              <span id="notes-help" className="text-body-sm text-text-caption flex items-center gap-1.5">
                <span aria-hidden="true" className={`w-2 h-2 rounded-full inline-block ${draftLabel.ok ? "bg-secondary" : "bg-outline-variant"}`} />
                <span>{draftLabel.text}</span>
              </span>
              <span className={`text-body-sm tabular-nums ${count > MAX_NOTES ? "text-status-error" : "text-text-caption"}`} aria-live="polite">{`${count} / ${MAX_NOTES}`}</span>
            </div>
          </div>
        ) : (
          <div>
            <NotesView html={saved.html} className="text-body-md text-on-surface leading-relaxed p-4 rounded-xl bg-surface-container-low" />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-body-sm text-text-caption flex items-center gap-1">
                {saved.savedAt ? (
                  <>
                    <Icon name="schedule" size={14} />
                    <span>{`Saved ${formatShortGb(saved.savedAt)}, ${formatClock(saved.savedAt)} IST`}</span>
                  </>
                ) : null}
              </span>
              <button ref={editButton} type="button" onClick={() => enterEdit(false, true)} className="h-10 px-4 rounded-lg bg-surface-container-low text-primary-container text-label-md hover:bg-surface-container-high inline-flex items-center gap-1.5">
                <Icon name="edit" size={18} />
                <span>Edit notes</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {children}

      {/* Save bar (edit mode): sticky above the phone tabs, at the bottom of the window on larger screens */}
      {mode === "edit" && (
        <div className="sticky bottom-20 md:bottom-4 z-30 mt-5 bg-surface-card/95 backdrop-blur rounded-xl shadow-md border border-border-subtle p-3 lg:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <p className="hidden sm:block lg:flex-1 min-w-0 text-body-sm text-text-caption">{`Saving shares the notes with ${startupName}.`}</p>
          {saveFailed && (
            <div role="alert" className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-error-container text-on-error-container text-body-sm">
              <span className="flex items-center gap-2 min-w-0">
                <Icon name="cloud_off" size={20} className="text-status-error shrink-0" />
                <span>Couldn&apos;t save notes. Check your connection and try again.</span>
              </span>
              <button type="button" onClick={save} className="shrink-0 text-label-md text-status-error font-bold hover:underline">
                Retry
              </button>
            </div>
          )}
          <div className="flex items-center gap-2 w-full sm:w-auto sm:self-end lg:self-auto shrink-0">
            {saved.notes && (
              <button type="button" onClick={discard} className="flex-1 sm:flex-none h-11 sm:h-10 px-4 rounded-lg bg-surface-container-low text-on-surface-variant text-label-md hover:bg-surface-container-high">
                Discard changes
              </button>
            )}
            <button type="button" onClick={save} disabled={saving} className="flex-1 sm:flex-none h-11 sm:h-10 px-5 rounded-lg bg-primary-container text-on-primary text-label-md shadow-sm hover:bg-primary-hover inline-flex items-center justify-center gap-1.5 disabled:opacity-60">
              <Icon name={saveFailed ? "sync_problem" : "save"} size={18} />
              <span>Save notes</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
