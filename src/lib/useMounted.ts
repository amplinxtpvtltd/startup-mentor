"use client";

import { useSyncExternalStore } from "react";

/**
 * False while the page is being built on the server (and during the first browser render),
 * true afterwards. A form that starts from a draft kept in the browser renders its editor only
 * when this is true, and reads the draft inside the editor's own `useState(() => ...)`.
 * That way the draft is read exactly once, the server and browser first render match, and the
 * form is never rebuilt while the person types.
 *
 * PROTOTYPE ONLY – remove before release: production drafts are saved on the server and arrive as page data.
 */
const subscribe = () => () => {};
export function useMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
