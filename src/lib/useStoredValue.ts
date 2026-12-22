"use client";

import { useMemo, useSyncExternalStore } from "react";
import { readStoredRaw, STORAGE_EVENT } from "./storage";

/**
 * Reads a value saved in the browser (see `./storage`) and re-renders when it changes.
 *
 * Why this exists: the server has no browser storage, so a screen that shows a
 * saved value must first render the `fallback` (same as the server did) and then
 * switch to the saved value. `useSyncExternalStore` does exactly that without a
 * hydration mismatch.
 *
 * `fallback` MUST be a constant defined outside the component (or a primitive),
 * otherwise a new object on every render would make the value look "changed".
 *
 * PROTOTYPE ONLY – remove before release: the demo keeps drafts and flags in
 * browser storage. In production this data comes from the server instead.
 */
export function useStoredValue<T>(key: string, fallback: T): T {
  const raw = useSyncExternalStore(subscribe, () => readStoredRaw(key), () => null);
  return useMemo(() => {
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback; // damaged text: behave as if nothing was saved
    }
  }, [raw, fallback]);
}

/** Tells React when saved values may have changed: another tab saved, or this tab did. */
function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(STORAGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(STORAGE_EVENT, onChange);
  };
}
