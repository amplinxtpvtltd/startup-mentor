"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { ApplicationsTab, ListQuery } from "@/lib/applications/types";
import { adminRoutes } from "@/lib/routes";

/** A change to the address: a value sets the parameter, undefined removes it. */
export type QueryChange = Partial<Record<keyof ListQuery, string | number | undefined>>;

/**
 * Moves the Applications page to a new tab / search / filter / page by changing the address
 * (`/applications?tab=…&q=…&page=2`). The server page reads it and loads that slice, so a
 * refresh or a shared link shows the same list (CONVENTIONS §4.6, §4.7).
 *
 * `pending` is true while the server loads the new list (the panel dims meanwhile).
 * Any change other than the page itself goes back to page 1.
 */
export function useListNav(tab: ApplicationsTab, query: ListQuery) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  /** Builds the address for `targetTab` with the given parameters. */
  function hrefFor(targetTab: ApplicationsTab, params: QueryChange): string {
    const base = adminRoutes.applications(targetTab === "applications" ? undefined : targetTab);
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === "") continue;
      if (key === "page" && Number(value) <= 1) continue; // page 1 is the default
      search.set(key, String(value));
    }
    const text = search.toString();
    if (!text) return base;
    return `${base}${base.includes("?") ? "&" : "?"}${text}`;
  }

  /** Same tab, some parameters changed. */
  function update(change: QueryChange) {
    const next: QueryChange = { ...query, ...change };
    if (!("page" in change)) next.page = undefined;
    startTransition(() => router.replace(hrefFor(tab, next), { scroll: false }));
  }

  /** Another tab: keeps the search text, drops the tab-specific filters. */
  function switchTab(nextTab: ApplicationsTab) {
    startTransition(() => router.replace(hrefFor(nextTab, { q: query.q }), { scroll: false }));
  }

  return { pending, update, switchTab };
}
