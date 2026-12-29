import type { DirectoryStartup, Interest } from "@/lib/mentor/types";

/**
 * Filtering, sorting and tags for "Find startups" (Mentor PRD M-28). Pure functions, so the rules are
 * in one place and the screen only draws the result.
 */

export type GroupKey = "stage" | "category" | "city" | "domains";

export interface FilterGroup {
  key: GroupKey;
  label: string;
  /** The options, in display order. They come from the data, so a count can never point at nothing. */
  options: string[];
  /** The values a startup has for this group. */
  of: (s: DirectoryStartup) => string[];
}

export type Picked = Record<GroupKey, string[]>;
export const emptyPicked = (): Picked => ({ stage: [], category: [], city: [], domains: [] });

export const SORTS = ["recommended", "newest", "name"] as const;
export type Sort = (typeof SORTS)[number];

const STAGE_ORDER = ["Idea", "Prototype", "MVP", "Early revenue", "Growth"];

/** The four filter groups. Stage has a fixed order; the others list the most common option first, then A to Z. */
export function buildGroups(directory: DirectoryStartup[]): FilterGroup[] {
  const defs: Array<Omit<FilterGroup, "options"> & { order?: string[] }> = [
    { key: "stage", label: "Stage", order: STAGE_ORDER, of: (s) => [s.stage] },
    { key: "category", label: "Category", of: (s) => [s.category] },
    { key: "city", label: "City", of: (s) => [s.city] },
    { key: "domains", label: "Innovation domains", of: (s) => s.domains },
  ];
  return defs.map((def) => {
    const count: Record<string, number> = {};
    for (const s of directory) for (const v of def.of(s)) count[v] = (count[v] ?? 0) + 1;
    const options = def.order ? def.order.filter((v) => count[v]) : Object.keys(count).sort((a, b) => (count[b] ?? 0) - (count[a] ?? 0) || a.localeCompare(b));
    return { key: def.key, label: def.label, options, of: def.of };
  });
}

/**
 * Does a startup pass the search and every group (optionally ignoring one group, for that group's counts)?
 * Inside a group the ticked options are OR; between groups they are AND.
 */
export function passes(s: DirectoryStartup, query: string, picked: Picked, groups: FilterGroup[], skip?: GroupKey): boolean {
  const q = query.trim().toLowerCase();
  if (q && !`${s.name} ${s.category} ${s.city}`.toLowerCase().includes(q)) return false;
  return groups.every((g) => {
    const chosen = picked[g.key];
    if (g.key === skip || chosen.length === 0) return true;
    const values = g.of(s);
    return chosen.some((v) => values.includes(v));
  });
}

/** What a card says about a startup, most important first: Assigned, Interest sent, Not this time, Matches your expertise. */
export type CardTag = "assigned" | "sent" | "declined" | "match";

export const TAGS: Record<CardTag, { label: string; className: string }> = {
  assigned: { label: "Assigned to you", className: "bg-secondary-container text-on-secondary-fixed-variant" },
  sent: { label: "Interest sent", className: "bg-tertiary-fixed text-on-tertiary-fixed-variant" },
  declined: { label: "Not this time", className: "bg-surface-container-low text-on-surface-variant border border-outline-variant" },
  match: { label: "Matches your expertise", className: "bg-secondary-container/60 text-on-secondary-fixed-variant" },
};

export function tagOf(s: DirectoryStartup, assigned: string[], offers: Interest[]): CardTag | null {
  if (assigned.includes(s.id)) return "assigned";
  const offer = offers.find((o) => o.startupId === s.id);
  if (offer) return offer.status;
  return s.match ? "match" : null;
}

/** Recommended: startups that match the mentor's domains first, then newest. Assigned ones go last (already theirs). */
export function sortDirectory(list: DirectoryStartup[], sort: Sort, assigned: string[]): DirectoryStartup[] {
  const rank = (s: DirectoryStartup) => (assigned.includes(s.id) ? 2 : s.match ? 0 : 1);
  return [...list].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "newest" ? b.addedAt - a.addedAt : rank(a) - rank(b) || b.addedAt - a.addedAt));
}

/** Reads a filter list from the address ("MVP,Idea") and keeps only values that really exist, so a crafted address can inject nothing. */
export function pickedFromParams(get: (key: string) => string | null | undefined, groups: FilterGroup[]): Picked {
  const picked = emptyPicked();
  for (const g of groups) picked[g.key] = (get(g.key) ?? "").split(",").filter((v) => g.options.includes(v));
  return picked;
}
