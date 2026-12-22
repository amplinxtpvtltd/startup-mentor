"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Lets a page put its own title in the Mentor header on phones (for example the startup's name on
 * its profile page). Without it the header shows the title for the page address (see `nav-config.ts`).
 *
 * A page draws `<PageTitle title="BuildTech Robotics" />`; the shell reads it with `usePageTitle()`.
 * The title is removed again when the page closes.
 */
let current: string | null = null;
const listeners = new Set<() => void>();

function set(title: string | null) {
  if (current === title) return;
  current = title;
  listeners.forEach((notify) => notify());
}

export function PageTitle({ title }: { title: string }) {
  useEffect(() => {
    set(title);
    return () => set(null);
  }, [title]);
  return null;
}

/** The title a page asked for, or null when it did not ask for one. */
export function usePageTitle(): string | null {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => current,
    () => null,
  );
}
