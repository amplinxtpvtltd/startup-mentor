"use client";

import { useEffect, useRef, useState } from "react";
import { MovingList } from "@/components/motion/MovingList";
import { Icon } from "@/components/ui/Icon";
import { MODEL_BADGES } from "@/lib/startup/mentorTypes";
import type { Mentor, MentorRequest } from "@/lib/startup/mentorTypes";
import { MentorCard } from "./MentorCard";

type Sort = "recommended" | "hours" | "years" | "name";
interface Filters {
  q: string;
  expertise: string[];
  domains: string[];
  models: string[];
  hours: number;
}
const EMPTY: Filters = { q: "", expertise: [], domains: [], models: [], hours: 0 };

const hoursLabel = (hours: number) => (hours === 0 ? "Any" : `${hours}+ hrs / month`);

/** A mentor matches when it fits every active filter group (any option inside one group is enough). */
function matches(mentor: Mentor, f: Filters): boolean {
  if (f.q) {
    const haystack = `${mentor.name} ${mentor.title} ${mentor.expertise.join(" ")} ${mentor.domains.join(" ")}`.toLowerCase();
    if (!haystack.includes(f.q)) return false;
  }
  if (f.expertise.length && !f.expertise.some((x) => mentor.expertise.includes(x))) return false;
  if (f.domains.length && !f.domains.some((x) => mentor.domains.includes(x))) return false;
  if (f.models.length && !f.models.includes(mentor.model)) return false;
  if (f.hours && mentor.hours < f.hours) return false;
  return true;
}

/**
 * "Find a mentor" tab (Startup PRD S-13): search, filters (expertise, domain, engagement model,
 * monthly hours), sort, and the mentor cards.
 *
 * Filters sit in a side panel on wide screens and in a bottom sheet on phones (opened with the
 * "Filters" button, closed with Esc, the dimmed area, or "Show N mentors"). Active filters show
 * as removable chips. The search is a plain text match, never treated as HTML.
 *
 * This runs in the browser over the list the server sent. A very large directory would instead
 * be filtered by the server (query parameters).
 */
export function FindMentors({
  mentors,
  expertise,
  domains,
  connections,
}: {
  mentors: Mentor[];
  expertise: string[];
  domains: string[];
  connections: Record<string, MentorRequest>;
}) {
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [sort, setSort] = useState<Sort>("recommended");
  const [sheetOpen, setSheetOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  // Esc closes the phone bottom sheet.
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSheet();
    };
    document.addEventListener("keydown", onKey);
    closeButton.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  function closeSheet() {
    setSheetOpen(false);
    openButton.current?.focus();
  }

  const order = (a: Mentor, b: Mentor) =>
    sort === "hours" ? b.hours - a.hours : sort === "years" ? b.years - a.years : sort === "name" ? a.name.localeCompare(b.name) : mentors.indexOf(a) - mentors.indexOf(b);
  const shown = mentors.filter((m) => matches(m, filters)).sort(order);

  /** Adds or removes one value of a checkbox group. */
  function toggle(group: "expertise" | "domains" | "models", value: string, on: boolean) {
    setFilters((current) => ({ ...current, [group]: on ? [...current[group], value] : current[group].filter((v) => v !== value) }));
  }
  const clearFilters = () => setFilters((current) => ({ ...EMPTY, q: current.q }));

  // Active filter chips (each removes one filter).
  const chips: Array<{ label: string; remove: () => void }> = [
    ...filters.expertise.map((x) => ({ label: x, remove: () => toggle("expertise", x, false) })),
    ...filters.domains.map((x) => ({ label: x, remove: () => toggle("domains", x, false) })),
    ...filters.models.map((x) => ({ label: MODEL_BADGES[x as keyof typeof MODEL_BADGES].label, remove: () => toggle("models", x, false) })),
    ...(filters.hours ? [{ label: hoursLabel(filters.hours), remove: () => setFilters((c) => ({ ...c, hours: 0 })) }] : []),
  ];

  /** One group of checkboxes with how many mentors each option has (counts use the full list). */
  const group = (name: "expertise" | "domains" | "models", options: Array<{ value: string; label: string; count: number; dot?: string }>) => (
    <div className="flex flex-col gap-2">
      {options.map((option) => (
        <label key={option.value} className="flex items-center justify-between gap-2 cursor-pointer text-body-md text-on-surface-variant hover:text-primary-container">
          <span className="flex items-center gap-2.5">
            <input
              type="checkbox"
              value={option.value}
              checked={filters[name].includes(option.value)}
              onChange={(event) => toggle(name, option.value, event.target.checked)}
              className="w-[18px] h-[18px] rounded cursor-pointer accent-primary-container"
            />
            {option.dot && <span aria-hidden="true" className={`w-2 h-2 rounded-full ${option.dot}`} />}
            <span>{option.label}</span>
          </span>
          <span className="text-body-sm text-text-caption">{option.count}</span>
        </label>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {/* Search + (phones) Filters button */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Icon name="search" size={20} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-caption" />
          <label htmlFor="mentor-search" className="sr-only">
            Search mentors
          </label>
          <input
            id="mentor-search"
            type="search"
            maxLength={60}
            autoComplete="off"
            placeholder="Search by name, expertise or company"
            value={filters.q}
            onChange={(event) => setFilters((c) => ({ ...c, q: event.target.value.trim().toLowerCase().slice(0, 60) }))}
            className="w-full h-11 sm:h-12 pl-11 pr-3 rounded-lg bg-surface-card border border-border-subtle text-body-md placeholder:text-text-caption outline-hidden focus:border-primary-container focus:ring-1 focus:ring-primary-container"
          />
        </div>
        <button
          ref={openButton}
          type="button"
          aria-controls="mentor-filters"
          aria-expanded={sheetOpen}
          onClick={() => setSheetOpen(true)}
          className="lg:hidden h-11 px-3.5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-1.5 shrink-0"
        >
          <Icon name="tune" size={18} />
          Filters
          {chips.length > 0 && <span className="px-1.5 rounded-full bg-secondary-container text-primary text-label-sm">{chips.length}</span>}
        </button>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <button key={chip.label} type="button" aria-label={`Remove filter ${chip.label}`} onClick={chip.remove} className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-surface-container text-primary-container text-label-sm hover:bg-surface-container-high">
              {chip.label}
              <Icon name="close" size={14} />
            </button>
          ))}
          <button type="button" onClick={clearFilters} className="text-label-sm text-secondary underline px-1">
            Clear all
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Dimmed area behind the phone sheet */}
        {sheetOpen && <div aria-hidden="true" onClick={closeSheet} className="lg:hidden fixed inset-0 z-[55] bg-on-surface/40" />}

        {/* Filters: side panel on wide screens, bottom sheet on phones */}
        <aside
          id="mentor-filters"
          aria-label="Filters"
          className={`lg:col-span-4 xl:col-span-3 lg:sticky lg:top-20 bg-surface-card lg:rounded-xl lg:border lg:border-border-subtle shadow-sm p-5 flex flex-col gap-5 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-[60] max-lg:max-h-[85vh] max-lg:overflow-y-auto max-lg:rounded-t-2xl max-lg:transition-transform motion-reduce:transition-none ${
            sheetOpen ? "" : "max-lg:translate-y-full max-lg:invisible"
          }`}
        >
          <div aria-hidden="true" className="lg:hidden w-12 h-1.5 rounded-full bg-outline-variant/60 mx-auto -mt-1" />
          <div className="flex items-center justify-between">
            <h2 className="text-headline-sm text-text-heading flex items-center gap-2">
              <Icon name="tune" className="text-primary-container" size={24} />
              Filters
            </h2>
            <div className="flex items-center gap-2">
              <button type="button" onClick={clearFilters} className="text-label-md text-primary-container hover:underline">
                Clear filters
              </button>
              <button ref={closeButton} type="button" aria-label="Close filters" onClick={closeSheet} className="lg:hidden w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
                <Icon name="close" size={20} />
              </button>
            </div>
          </div>
          <fieldset>
            <legend className="text-title text-text-heading mb-2">Expertise</legend>
            {group("expertise", expertise.map((x) => ({ value: x, label: x, count: mentors.filter((m) => m.expertise.includes(x)).length })))}
          </fieldset>
          <div className="h-px bg-border-subtle" />
          <fieldset>
            <legend className="text-title text-text-heading mb-2">Domain</legend>
            {group("domains", domains.map((x) => ({ value: x, label: x, count: mentors.filter((m) => m.domains.includes(x)).length })))}
          </fieldset>
          <div className="h-px bg-border-subtle" />
          <fieldset>
            <legend className="text-title text-text-heading mb-2">Engagement model</legend>
            {group("models", Object.entries(MODEL_BADGES).map(([key, badge]) => ({ value: key, label: badge.label, count: mentors.filter((m) => m.model === key).length, dot: badge.dotClassName })))}
          </fieldset>
          <div className="h-px bg-border-subtle" />
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="mentor-hours" className="text-title text-text-heading">
                Availability
              </label>
              <span className="px-2 py-0.5 rounded bg-surface-container text-primary-container text-label-sm">{hoursLabel(filters.hours)}</span>
            </div>
            <input
              id="mentor-hours"
              type="range"
              min={0}
              max={8}
              step={1}
              value={filters.hours}
              onChange={(event) => setFilters((c) => ({ ...c, hours: Number(event.target.value) || 0 }))}
              aria-describedby="mentor-hours-help"
              className="w-full accent-primary-container"
            />
            <div id="mentor-hours-help" className="flex justify-between text-body-sm text-text-caption mt-1">
              <span>Any</span>
              <span>4 hrs</span>
              <span>8+ hrs / month</span>
            </div>
          </div>
          {/* Phones only: close the sheet and show the results */}
          <button type="button" onClick={closeSheet} className="lg:hidden h-12 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2">
            <span>{`Show ${shown.length} ${shown.length === 1 ? "mentor" : "mentors"}`}</span>
            <Icon name="east" size={18} />
          </button>
        </aside>

        {/* Results */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-title text-text-heading" aria-live="polite">
              <span>{`${shown.length} ${shown.length === 1 ? "mentor" : "mentors"}`}</span>
            </p>
            <div className="relative">
              <label htmlFor="mentor-sort" className="sr-only">
                Sort mentors
              </label>
              <select
                id="mentor-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value as Sort)}
                className="appearance-none h-10 pl-3 pr-9 rounded-lg bg-surface-card border border-border-subtle text-body-md cursor-pointer outline-hidden focus:border-primary-container"
              >
                <option value="recommended">Sort: Recommended</option>
                <option value="hours">Sort: Most available</option>
                <option value="years">Sort: Most experience</option>
                <option value="name">Sort: Name A–Z</option>
              </select>
              <Icon name="expand_more" size={18} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-caption pointer-events-none" />
            </div>
          </div>
          <MovingList as="div" className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
            {shown.map((mentor) => (
              <MentorCard key={mentor.id} mentor={mentor} connection={connections[mentor.id]} />
            ))}
          </MovingList>
          {shown.length === 0 && (
            <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-8 text-center">
              <p className="text-title text-text-heading">No mentors match these filters</p>
              <button
                type="button"
                onClick={() => setFilters(EMPTY)}
                className="mt-3 h-10 px-4 rounded-lg bg-surface-card border border-border-subtle text-label-md text-primary-container hover:bg-surface-container-low"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
