"use client";

import { useEffect, useRef, useState } from "react";
import { currentTime } from "./datetime";

/**
 * Saves a form's values shortly after the person stops typing ("autosave", Startup PRD §4.2).
 *
 * - `value` is the whole form state. When it changes, a save runs after `delayMs` of quiet.
 * - The first value is NOT saved (nothing changed yet), and neither is a value that did not change.
 * - Returns `saving`, which the header shows as "Saving…" / "All changes saved", and `savedAt` (the time of the last good save).
 * - If a save fails the indicator returns to "saved" only when it worked; `failed` turns true so the
 *   screen can warn the person that the latest changes are not saved.
 *
 * - If the person leaves the screen (Next, Back, Save & exit) before the wait is over, the waiting
 *   change is saved right away so nothing typed is lost.
 *
 * - `saveNow()` saves at once and tells whether it worked. Screens wait for it before they open a page
 *   that reads these answers again. Pass a value when the screen just changed it in the same click.
 *
 * `save` must be a stable function (declared outside the component, or wrapped in useCallback).
 */
export function useAutosave<T>(save: (value: T) => Promise<void> | void, value: T, delayMs = 600): {
  saving: boolean;
  failed: boolean;
  savedAt: number | null;
  saveNow: (override?: T) => Promise<boolean>;
} {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null); // when the last save worked (milliseconds), for "Saved · 2 min ago"
  const lastSeen = useRef(value); // the value that was last handled; the first value is never saved
  // The change that is waiting for its save (null when everything is saved), and the latest save function.
  const waiting = useRef<{ value: T } | null>(null);
  const latestSave = useRef(save);
  // The save that is running now, so saveNow() can wait for it and an older answer never lands last.
  const running = useRef<Promise<unknown> | null>(null);

  useEffect(() => {
    latestSave.current = save;
  }, [save]);

  // On leaving the screen: save whatever is still waiting (the server call is fire-and-forget here).
  useEffect(
    () => () => {
      if (waiting.current) {
        const pending = waiting.current;
        waiting.current = null;
        void Promise.resolve(latestSave.current(pending.value)).catch(() => undefined);
      }
    },
    [],
  );

  useEffect(() => {
    // Nothing changed yet (the first value, or React re-running this effect in development): nothing to save.
    if (Object.is(lastSeen.current, value)) return;
    lastSeen.current = value;
    setSaving(true);
    waiting.current = { value };
    const timer = setTimeout(async () => {
      waiting.current = null;
      try {
        const request = Promise.resolve(save(value));
        running.current = request.catch(() => undefined);
        await request;
        setFailed(false);
        setSavedAt(currentTime());
      } catch {
        setFailed(true);
      } finally {
        setSaving(false);
      }
    }, delayMs);
    return () => clearTimeout(timer); // typing again restarts the wait
  }, [value, save, delayMs]);

  async function saveNow(override?: T): Promise<boolean> {
    const latest = override ?? value;
    waiting.current = null; // nothing left for the "leaving the screen" save
    lastSeen.current = latest;
    setSaving(true);
    try {
      await running.current;
      await save(latest);
      setFailed(false);
      setSavedAt(currentTime());
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { saving, failed, savedAt, saveNow };
}
