"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { MentorEmpty } from "@/components/mentor/MentorEmpty";
import { DAY } from "@/lib/datetime";
import { buildGroups, emptyPicked, passes, pickedFromParams, SORTS, sortDirectory, TAGS, tagOf, type Picked, type Sort } from "@/lib/mentor/directory";
import { withdrawOffer } from "@/lib/mentor/offers";
import type { DirectoryStartup, Interest, MentorData } from "@/lib/mentor/types";
import { mentorRoutes } from "@/lib/portal/routes";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useStoredValue } from "@/lib/useStoredValue";
// PROTOTYPE ONLY – remove before release: offers and capacity the demo mentor saved in this browser.
import { capacityFromProfile, MENTOR_KEYS, mergeSentOffers } from "@/demo/mentor/mentorStore";

type TabId = "find" | "interest";

interface ViewState {
  tab: TabId;
  query: string;
  sort: Sort;
  picked: Picked;
}

/** The address parts the page reads for this screen. */
export interface FindStartupsParams {
  tab?: string;
  q?: string;
  sort?: string;
  stage?: string;
  category?: string;
  city?: string;
  help?: string;
}

const NO_LIST: unknown[] = [];
const NO_PROFILE: { startups?: unknown } = {};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const ago = (ms: number, now: number) => {
  const days = Math.max(0, Math.round((now - ms) / DAY));
  return days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};

/**
 * Find startups (Mentor PRD M-28): browse the programme's startups with search, filters and sort, and
 * follow the offers the mentor sent ("My interest"). The mentor offers to mentor; AmpliNxt reviews every
 * offer and makes the match. Search, filters, sort and tab live in the address, so links and Back keep them.
 */
export function FindStartupsScreen({ data, params }: { data: MentorData; params: FindStartupsParams }) {
  const { showToast } = useToast();
  const now = data.now;
  const groups = useMemo(() => buildGroups(data.directory), [data.directory]);
  const isWide = useMediaQuery("(min-width: 1024px)");

  // Search, filters, sort and tab. Only known values are accepted from the address.
  const [view, setView] = useState<ViewState>(() => ({
    tab: params.tab === "interest" ? "interest" : "find",
    query: (params.q ?? "").slice(0, 80),
    sort: SORTS.find((s) => s === params.sort) ?? "recommended",
    picked: pickedFromParams((key) => params[key as keyof FindStartupsParams], groups),
  }));
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetOpener = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const interestTab = useRef<HTMLButtonElement>(null);
  const findTab = useRef<HTMLButtonElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const open = sheetOpen && !isWide; // growing to the wide layout closes the sheet

  // PROTOTYPE ONLY – remove before release: offers the demo mentor sent or withdrew, and the saved capacity.
  const storedSent = useStoredValue<unknown>(MENTOR_KEYS.sentOffers, null);
  const storedWithdrawn = useStoredValue<unknown[]>(MENTOR_KEYS.withdrawnOffers, NO_LIST);
  const storedProfile = useStoredValue<{ startups?: unknown }>(MENTOR_KEYS.profile, NO_PROFILE);
  const capacity = capacityFromProfile(storedProfile);
  const offers: Interest[] = useMemo(() => mergeSentOffers(data.interests, storedSent).filter((o) => !storedWithdrawn.includes(o.startupId)), [data.interests, storedSent, storedWithdrawn]);

  // Startups AmpliNxt assigned to this mentor that are still running (New / Active).
  const running = data.assignments.filter((a) => a.status === "new" || a.status === "active");
  const assigned = running.map((a) => a.startupId);

  /** Applies a change and keeps the address in step (no reload). The ?demo= switch is kept while testing. */
  function update(change: Partial<ViewState>) {
    const next = { ...view, ...change };
    setView(next);
    const search = new URLSearchParams();
    if (next.tab === "interest") search.set("tab", "interest");
    if (next.query.trim()) search.set("q", next.query.trim());
    for (const g of groups) if (next.picked[g.key].length) search.set(g.key, next.picked[g.key].join(","));
    if (next.sort !== "recommended") search.set("sort", next.sort);
    const keep = new URLSearchParams(window.location.search).get("demo"); // PROTOTYPE ONLY – keep ?demo= while testing
    if (keep) search.set("demo", keep);
    const text = search.toString();
    window.history.replaceState(null, "", window.location.pathname + (text ? `?${text}` : ""));
  }

  const pickedTotal = groups.reduce((n, g) => n + view.picked[g.key].length, 0);
  const shown = sortDirectory(
    data.directory.filter((s) => passes(s, view.query, view.picked, groups)),
    view.sort,
    assigned,
  );
  const clearAll = () => update({ picked: emptyPicked(), query: "" });

  function toggle(group: (typeof groups)[number], value: string, on: boolean) {
    const list = view.picked[group.key];
    update({ picked: { ...view.picked, [group.key]: on ? (list.includes(value) ? list : [...list, value]) : list.filter((v) => v !== value) } });
  }

  // While the phone filter sheet is open: Esc closes it and the page behind does not scroll.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setSheetOpen(false);
        sheetOpener.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("overflow-hidden");
    closeButton.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("overflow-hidden");
    };
  }, [open]);

  function closeSheet() {
    setSheetOpen(false);
    sheetOpener.current?.focus();
  }

  // Arrow keys move between the two tabs (WAI-ARIA tabs pattern).
  function tabKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const next: TabId = view.tab === "find" ? "interest" : "find";
    update({ tab: next });
    requestAnimationFrame(() => (next === "find" ? findTab : interestTab).current?.focus());
  }

  // My interest: offers still shown (not assigned yet), waiting ones first, then newest.
  const mine = offers
    .flatMap((o) => {
      const s = data.directory.find((d) => d.id === o.startupId);
      return s && !assigned.includes(s.id) ? [{ o, s }] : [];
    })
    .sort((a, b) => (a.o.status === "sent" ? 0 : 1) - (b.o.status === "sent" ? 0 : 1) || b.o.at - a.o.at);
  const waiting = mine.filter((x) => x.o.status === "sent").length;
  const declined = mine.length - waiting;

  async function withdraw(s: DirectoryStartup) {
    await withdrawOffer(s.id);
    showToast(`Offer to ${s.name} withdrawn`, "success", "center");
    requestAnimationFrame(() => interestTab.current?.focus());
  }

  const tabClass = (on: boolean) => `pb-3 -mb-px border-b-2 text-label-md ${on ? "border-primary-container text-primary-container" : "border-transparent text-on-surface-variant hover:text-primary-container"}`;

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8 pb-24 md:pb-12">
      {/* Title, one-line explanation and the mentor's capacity */}
      <div className="mb-5 flex flex-col md:flex-row md:items-end justify-between gap-2 md:gap-4">
        <div className="max-w-3xl">
          <h1 className="text-headline-md text-text-heading">Find startups</h1>
          <p className="text-body-md text-text-caption mt-1">Browse startups in the AmpliNxt programme. Offer to mentor the ones that fit your expertise. AmpliNxt reviews every offer and makes the match.</p>
        </div>
        <p className="shrink-0 text-body-sm text-on-surface-variant font-medium whitespace-nowrap">{`You mentor ${assigned.length} of ${capacity} startups`}</p>
      </div>

      {/* Tabs: Find startups · My interest (count). Full width on phones, underline style everywhere. */}
      <div role="tablist" aria-label="Find startups" onKeyDown={tabKeys} className="grid grid-cols-2 sm:flex sm:gap-8 border-b border-border-subtle mb-5">
        <button ref={findTab} type="button" role="tab" aria-selected={view.tab === "find"} aria-controls="panel-find" tabIndex={view.tab === "find" ? 0 : -1} onClick={() => update({ tab: "find" })} className={`${tabClass(view.tab === "find")} text-center`}>
          Find startups
        </button>
        <button ref={interestTab} type="button" role="tab" aria-selected={view.tab === "interest"} aria-controls="panel-interest" tabIndex={view.tab === "interest" ? 0 : -1} onClick={() => update({ tab: "interest" })} className={`${tabClass(view.tab === "interest")} inline-flex items-center justify-center gap-2`}>
          <span>My interest</span>
          {mine.length > 0 && <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-primary-container text-label-sm">{mine.length}</span>}
        </button>
      </div>

      {view.tab === "find" ? (
        <section id="panel-find" role="tabpanel" aria-labelledby="tab-find">
          {/* Toolbar: search · Filters button (phones and tablets only) · sort */}
          <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 sm:max-w-md">
              <Icon name="search" size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-caption pointer-events-none" />
              <label htmlFor="search" className="sr-only">
                Search by name, category or city
              </label>
              <input
                ref={searchBox}
                id="search"
                type="search"
                maxLength={80}
                autoComplete="off"
                placeholder="Search by name, category or city"
                value={view.query}
                onChange={(e) => update({ query: e.target.value })}
                className="w-full h-11 pl-10 pr-10 rounded-lg bg-surface-card shadow-sm border border-border-subtle text-body-md text-on-surface placeholder:text-text-caption focus:outline-hidden focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container"
              />
              {view.query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    update({ query: "" });
                    searchBox.current?.focus();
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-text-caption hover:bg-surface-container-low"
                >
                  <Icon name="close" size={18} />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-3">
              <button
                ref={sheetOpener}
                type="button"
                aria-controls="filters"
                aria-expanded={open}
                onClick={() => setSheetOpen(true)}
                className="lg:hidden h-11 px-4 rounded-lg bg-surface-card shadow-sm border border-border-subtle text-label-md text-on-surface inline-flex items-center justify-center gap-2 hover:bg-surface-container-low"
              >
                <Icon name="tune" size={20} className="text-on-surface-variant" />
                <span>Filters</span>
                {pickedTotal > 0 && <span className="min-w-[20px] h-5 px-1 rounded-full bg-primary-container text-on-primary text-label-sm flex items-center justify-center">{pickedTotal}</span>}
              </button>
              <div className="flex items-center gap-2">
                <label htmlFor="sort" className="hidden sm:inline text-body-sm text-text-caption whitespace-nowrap">
                  Sort by
                </label>
                <select
                  id="sort"
                  aria-label="Sort startups"
                  value={view.sort}
                  onChange={(e) => update({ sort: SORTS.find((s) => s === e.target.value) ?? "recommended" })}
                  className="w-full sm:w-auto h-11 pl-3 pr-8 rounded-lg bg-surface-card shadow-sm border border-border-subtle text-body-md text-on-surface focus:outline-hidden focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container"
                >
                  <option value="recommended">Recommended</option>
                  <option value="newest">Newest</option>
                  <option value="name">Name A–Z</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Backdrop for the phone filter sheet */}
            {open && <div className="lg:hidden fixed inset-0 z-40 bg-on-surface/50" onClick={closeSheet} />}

            {/* Filters: a sticky left panel (260px) on wide screens, a bottom sheet with a sticky footer on phones and tablets */}
            <aside
              id="filters"
              aria-labelledby="filters-title"
              role={open ? "dialog" : undefined}
              aria-modal={open ? true : undefined}
              className={`filter-sheet ${open ? "fs-open" : ""} fixed inset-x-0 bottom-0 z-50 max-h-[88vh] rounded-t-2xl shadow-2xl flex flex-col bg-surface-card lg:static lg:z-auto lg:max-h-none lg:w-[260px] lg:shrink-0 lg:rounded-xl lg:shadow-sm lg:sticky lg:top-20`}
            >
              <div className="shrink-0 px-4 pt-3 pb-3 lg:px-5 lg:pt-5 lg:pb-4 border-b border-border-subtle">
                <div className="lg:hidden w-10 h-1 bg-outline-variant rounded-full mx-auto mb-3" aria-hidden="true" />
                <div className="flex items-center justify-between">
                  <h2 id="filters-title" className="text-headline-sm text-text-heading">
                    Filters
                  </h2>
                  <button type="button" onClick={clearAll} className="hidden lg:inline text-label-md text-primary-container hover:underline">
                    Clear all
                  </button>
                  <button ref={closeButton} type="button" aria-label="Close filters" onClick={closeSheet} className="lg:hidden w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low">
                    <Icon name="close" size={24} />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto no-scrollbar px-4 lg:px-5 divide-y divide-border-subtle">
                {groups.map((g) => (
                  <fieldset key={g.key} className="py-4">
                    <legend className="float-left w-full text-label-md text-text-heading mb-3">{g.label}</legend>
                    <div className="clear-both flex flex-wrap gap-2 lg:flex-col lg:gap-2.5">
                      {g.options.map((v) => {
                        const count = data.directory.filter((s) => passes(s, view.query, view.picked, groups, g.key) && g.of(s).includes(v)).length;
                        const on = view.picked[g.key].includes(v);
                        return (
                          <label
                            key={v}
                            className={`cursor-pointer select-none inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-label-md has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-container/40 ${
                              on ? "bg-primary-container border-primary-container text-on-primary" : "bg-surface-card border-outline-variant text-on-surface-variant"
                            } lg:flex lg:justify-between lg:px-0 lg:py-0 lg:rounded-none lg:border-0 lg:bg-transparent lg:text-body-md ${on ? "lg:text-text-heading lg:font-medium" : "lg:text-on-surface-variant hover:lg:text-text-heading"}`}
                          >
                            <span className="inline-flex items-center gap-2.5">
                              <input type="checkbox" value={v} checked={on} onChange={(e) => toggle(g, v, e.target.checked)} className="sr-only lg:not-sr-only lg:w-4 lg:h-4 lg:rounded lg:border-outline-variant lg:accent-[#0d468d]" />
                              <span>{v}</span>
                            </span>
                            <span className={`text-body-sm ${on ? "text-white/80 lg:text-on-surface-variant" : "text-text-caption"}`}>{isWide ? `(${count})` : String(count)}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
              {/* Sheet footer (phones and tablets): Clear all + Show N startups (closes the sheet) */}
              <div className="lg:hidden shrink-0 px-4 py-3.5 border-t border-border-subtle flex items-center justify-between gap-4" style={{ paddingBottom: "calc(0.875rem + env(safe-area-inset-bottom, 0px))" }}>
                <button type="button" onClick={clearAll} className="h-11 px-3 rounded-lg text-label-md text-primary-container hover:bg-surface-container-low">
                  Clear all
                </button>
                <button type="button" onClick={closeSheet} className="h-11 px-6 rounded-lg bg-primary-container text-on-primary text-label-md hover:bg-primary-hover">
                  {`Show ${plural(shown.length, "startup")}`}
                </button>
              </div>
            </aside>

            {/* Results */}
            <div className="flex-1 min-w-0 w-full">
              {/* Ticked filters as removable chips + Clear all */}
              {pickedTotal > 0 && (
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {groups.flatMap((g) =>
                    view.picked[g.key].map((v) => (
                      <button
                        key={`${g.key}-${v}`}
                        type="button"
                        aria-label={`Remove filter ${v}`}
                        onClick={() => update({ picked: { ...view.picked, [g.key]: view.picked[g.key].filter((x) => x !== v) } })}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-surface-container-low border border-outline-variant text-label-md text-on-surface hover:bg-surface-container-high"
                      >
                        <span>{v}</span>
                        <Icon name="close" size={16} className="text-on-surface-variant" />
                      </button>
                    )),
                  )}
                  <button type="button" onClick={() => update({ picked: emptyPicked() })} className="ml-1 h-8 px-1 text-label-md text-primary-container hover:underline">
                    Clear all
                  </button>
                </div>
              )}
              <p className="text-label-md text-on-surface-variant mb-3" aria-live="polite">
                {plural(shown.length, "startup")}
              </p>

              {shown.length > 0 && (
                <ul className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4" aria-label="Startups">
                  {shown.map((s) => {
                    const tag = tagOf(s, assigned, offers);
                    const assignment = running.find((a) => a.startupId === s.id);
                    const href = tag === "assigned" && assignment ? mentorRoutes.request(assignment.id) : `${mentorRoutes.startup(s.id)}?from=directory`;
                    const label = tag === "assigned" ? "Open startup" : "View startup";
                    return (
                      <li key={s.id} className="bg-surface-card rounded-xl shadow-sm hover:shadow-md transition-shadow p-4 lg:p-5 flex flex-col">
                        <div className="flex-1">
                          <div className="flex items-start gap-3">
                            <span aria-hidden="true" className="w-11 h-11 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center justify-center text-label-md shrink-0">
                              {s.initials}
                            </span>
                            <div className="min-w-0">
                              <h2 className="text-headline-sm text-text-heading break-words">{s.name}</h2>
                              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary-container text-label-sm whitespace-nowrap">{s.stage}</span>
                            </div>
                          </div>
                          <p className="mt-2.5 text-body-sm text-text-caption">{`${s.category} · ${s.city}`}</p>
                          <p className="mt-1.5 text-body-md text-on-surface line-clamp-2">{s.summary}</p>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {s.help.slice(0, 3).map((h) => (
                              <span key={h} className="px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant text-label-sm">
                                {h}
                              </span>
                            ))}
                            {tag && <span className={`px-2.5 py-1 rounded-full text-label-sm ${TAGS[tag].className}`}>{TAGS[tag].label}</span>}
                          </div>
                        </div>
                        <Link href={href} aria-label={`${label}: ${s.name}`} className="mt-5 h-10 rounded-lg border border-primary-container text-primary-container text-label-md hover:bg-surface-container-low inline-flex items-center justify-center">
                          {label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* No results: names the search if there is one; the button clears what is set */}
              {shown.length === 0 && (
                <div className="bg-surface-card rounded-xl shadow-sm px-6 py-12 md:py-14 flex flex-col items-center text-center">
                  <span className="w-16 h-16 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center mb-4">
                    <Icon name="search_off" size={30} />
                  </span>
                  <h2 className="text-headline-sm text-text-heading break-words max-w-full">{view.query.trim() ? `No startups match “${view.query.trim()}”` : "No startups match these filters"}</h2>
                  <p className="text-body-md text-text-caption mt-1 max-w-sm">Check the spelling, or clear the search and filters.</p>
                  <button
                    type="button"
                    onClick={() => {
                      clearAll();
                      searchBox.current?.focus();
                    }}
                    className="mt-5 h-10 px-5 rounded-lg border-[1.5px] border-primary-container text-primary-container text-label-md hover:bg-surface-container-low"
                  >
                    {view.query.trim() && pickedTotal === 0 ? "Clear search" : "Clear search and filters"}
                  </button>
                </div>
              )}

              <p className="mt-5 px-4 py-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
                <Icon name="info" size={18} className="text-secondary shrink-0" />
                <span>Startups share a short summary here. Pitch deck, traction and founders are shared once AmpliNxt assigns a startup to you.</span>
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section id="panel-interest" role="tabpanel" aria-labelledby="tab-interest">
          {mine.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-4 text-body-md text-on-surface-variant">
              {waiting > 0 && (
                <span className="inline-flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-status-warning" />
                  <span>{`${waiting} waiting for AmpliNxt`}</span>
                </span>
              )}
              {waiting > 0 && declined > 0 && <span className="text-outline-variant">·</span>}
              {declined > 0 && (
                <span className="inline-flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-text-caption" />
                  <span>{`${declined} not taken forward`}</span>
                </span>
              )}
            </p>
          )}
          {mine.length > 0 && (
            <ul className="flex flex-col gap-4" aria-label="Your offers to mentor">
              {mine.map(({ o, s }) => (
                <OfferCard
                  key={s.id}
                  offer={o}
                  startup={s}
                  now={now}
                  onWithdraw={() => withdraw(s)}
                  onSimilar={() => update({ tab: "find", query: "", picked: { ...emptyPicked(), category: [s.category] } })}
                />
              ))}
            </ul>
          )}
          {mine.length === 0 && (
            <MentorEmpty art="startups" icon="volunteer_activism" title="No offers yet" text="When you offer to mentor a startup, you can follow AmpliNxt's review here.">
              <button
                type="button"
                onClick={() => {
                  update({ tab: "find" });
                  requestAnimationFrame(() => findTab.current?.focus());
                }}
                className="mt-4 h-10 px-4 rounded-lg bg-primary-container text-on-primary text-label-md hover:bg-primary-hover"
              >
                Browse startups
              </button>
            </MentorEmpty>
          )}
          <p className="mt-5 px-4 py-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
            <Icon name="info" size={18} className="text-secondary shrink-0" />
            <span>AmpliNxt reviews every offer. When it assigns a startup to you, it moves to Startup Requests.</span>
          </p>
        </section>
      )}
    </div>
  );
}

/**
 * One offer in "My interest". Sent: View startup + Withdraw (two steps: Withdraw, then Confirm withdraw,
 * with Keep offer to back out). Not taken forward: AmpliNxt's note and "Find similar startups".
 */
function OfferCard({ offer, startup: s, now, onWithdraw, onSimilar }: { offer: Interest; startup: DirectoryStartup; now: number; onWithdraw: () => void; onSimilar: () => void }) {
  const sent = offer.status === "sent";
  const [confirming, setConfirming] = useState(false);
  const withdrawButton = useRef<HTMLButtonElement>(null);
  return (
    <li className="bg-surface-card rounded-xl shadow-sm p-4 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6">
      <div className="flex items-start gap-4 flex-1 min-w-0">
        <span aria-hidden="true" className={`w-12 h-12 rounded-xl ${sent ? "bg-primary-fixed text-on-primary-fixed" : "bg-secondary-container text-on-secondary-fixed-variant"} flex items-center justify-center text-label-md shrink-0`}>
          {s.initials}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h2 className="text-headline-sm text-text-heading">{s.name}</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant text-label-sm">{s.stage}</span>
            <span className={`px-2.5 py-0.5 rounded-full text-label-sm ${TAGS[offer.status].className}`}>{TAGS[offer.status].label}</span>
          </div>
          <p className="text-body-md text-on-surface-variant">{`${s.category} · ${s.city}`}</p>
          <p className="text-body-sm text-text-caption mt-0.5">{sent ? `Sent ${ago(offer.at, now)} · Waiting for AmpliNxt` : `Reviewed ${ago(offer.reviewedAt ?? offer.at, now)}`}</p>
          {sent && offer.focus && offer.focus.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-label-sm text-on-surface-variant mr-0.5">Your focus:</span>
              {offer.focus.map((x) => (
                <span key={x} className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface text-label-sm">
                  {x}
                </span>
              ))}
            </div>
          )}
          {!sent && offer.reason && <p className="mt-3 px-3.5 py-2.5 rounded-lg bg-surface-container-low text-body-md text-on-surface-variant max-w-2xl">{offer.reason}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 lg:shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-border-subtle">
        {sent ? (
          <>
            <Link href={`${mentorRoutes.startup(s.id)}?from=interest`} aria-label={`View startup: ${s.name}`} className="h-10 px-4 rounded-lg text-label-md text-primary-container hover:bg-surface-container-low inline-flex items-center">
              View startup
            </Link>
            {confirming && (
              <button
                type="button"
                onClick={() => {
                  setConfirming(false);
                  requestAnimationFrame(() => withdrawButton.current?.focus());
                }}
                className="h-10 px-3 rounded-lg text-label-md text-on-surface-variant hover:bg-surface-container-low"
              >
                Keep offer
              </button>
            )}
            <button
              ref={withdrawButton}
              type="button"
              onClick={() => (confirming ? onWithdraw() : setConfirming(true))}
              className={confirming ? "h-10 px-4 rounded-lg bg-status-error text-white text-label-md hover:opacity-90" : "h-10 px-4 rounded-lg border border-status-error text-status-error text-label-md hover:bg-error-container"}
            >
              {confirming ? "Confirm withdraw" : "Withdraw"}
            </button>
          </>
        ) : (
          <button type="button" onClick={onSimilar} className="h-10 px-4 rounded-lg border border-primary-container text-primary-container text-label-md hover:bg-surface-container-low w-full sm:w-auto">
            Find similar startups
          </button>
        )}
      </div>
    </li>
  );
}
