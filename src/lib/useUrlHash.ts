"use client";

import { useSyncExternalStore } from "react";

/**
 * Reads and changes the "#part" at the end of the page address.
 *
 * Used for tabs that notifications and other pages link to directly
 * (`/startup/application#rounds` opens the "Selection rounds" tab).
 *
 * Why not a plain `window.location.hash`: the server has no address hash, so the
 * first render must match the server ("") and only then show the real hash.
 * `useSyncExternalStore` does exactly that.
 */

/** Sent by `replaceUrlHash`, because `history.replaceState` raises no event of its own. */
const HASH_CHANGED_EVENT = "aeco:hash-changed";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  window.addEventListener(HASH_CHANGED_EVENT, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(HASH_CHANGED_EVENT, onChange);
  };
}

/** The address hash without "#" ("" on the server and during hydration). */
export function useUrlHash(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => "",
  );
}

/**
 * Puts a hash in the address without adding a history entry, and tells `useUrlHash` readers.
 * The query part ("?request=…") is kept unless `dropQuery` is true.
 */
export function replaceUrlHash(hash: string, options: { dropQuery?: boolean } = {}): void {
  const base = options.dropQuery ? window.location.pathname : "";
  window.history.replaceState(null, "", `${base}#${hash}`);
  window.dispatchEvent(new Event(HASH_CHANGED_EVENT));
}
