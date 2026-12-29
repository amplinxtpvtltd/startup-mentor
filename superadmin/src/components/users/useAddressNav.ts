"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

/**
 * Changes the page address (filters, tab, page) without a full reload.
 *
 * Why the address: a refresh or a shared link opens the same view, and the server
 * page reads the values and does the filtering (CONVENTIONS §4.6). `router.replace`
 * runs inside a transition, so the current list stays on screen (dimmed via
 * `pending`) until the new one arrives. The scroll position is kept.
 */
export function useAddressNav(path: string) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const go = useCallback(
    (search: string) => {
      startTransition(() => router.replace(`${path}${search}`, { scroll: false }));
    },
    [path, router],
  );

  return { go, pending };
}
