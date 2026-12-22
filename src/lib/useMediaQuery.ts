"use client";

import { useSyncExternalStore } from "react";

/**
 * True while the browser window matches a CSS media query, e.g. `useMediaQuery("(min-width: 1024px)")`.
 * Updates by itself when the window is resized. On the server (and during the first page load) it is
 * `false`, so server and browser draw the same page before the browser's real answer is applied.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
