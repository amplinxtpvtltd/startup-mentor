import { readStored, writeStored } from "@/lib/storage";

/**
 * The notes a mentor is still writing, kept on THIS device so a reload or a lost connection loses nothing
 * (Mentor PRD M-20). Drafts are not sent to the server. Key: "aeco.mentor.sessionNotes.draft".
 */
const DRAFT_KEY = "mentor.sessionNotes.draft";

export interface NotesDraft {
  html: string;
  /** When the draft was saved (milliseconds). */
  at: number;
}

export const readDraft = (sessionId: string): NotesDraft | null => readStored<Record<string, NotesDraft>>(DRAFT_KEY, {})[sessionId] ?? null;

/** Saves the draft. Returns false when the browser could not keep it. */
export function writeDraft(sessionId: string, draft: NotesDraft): boolean {
  return writeStored(DRAFT_KEY, { ...readStored<Record<string, NotesDraft>>(DRAFT_KEY, {}), [sessionId]: draft });
}

export function clearDraft(sessionId: string): void {
  const { [sessionId]: _removed, ...rest } = readStored<Record<string, NotesDraft>>(DRAFT_KEY, {});
  void _removed;
  writeStored(DRAFT_KEY, rest);
}
