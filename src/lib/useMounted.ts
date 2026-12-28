"use client";

import { useSyncExternalStore } from "react";

/**
 * False while the page is being built on the server (and during the first browser render),
 * true afterwards. Used by screens that show something only the browser knows, such as the
 * person's own time zone or an unsent text draft (see lib/mentor/notesDraft.ts). Waiting for
 * this keeps the server and browser first render identical (no hydration mismatch), and a form
 * built after it reads its starting values exactly once, so it is never rebuilt while typing.
 */
const subscribe = () => () => {};
export function useMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
