"use client";

import { useId, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { decisionLabel, reviewStatusLabel } from "@/lib/applications/display";
import { DECISION_FILTERS, REVIEW_STATUS_ORDER, type ApplicationsTab, type CohortOption, type DomainOption, type ListQuery } from "@/lib/applications/types";
import { FILTER_SELECT } from "./styles";
import type { QueryChange } from "./useListNav";

/**
 * Filters of the Applications page (prototype): which drop-downs each tab has.
 *   Applications ..... Cohort · Status · Domain (each with "All") + "Clear filters"
 *   Selection rounds . Cohort (no "All": opens on the default cohort)
 *   Final decision ... Cohort (no "All") · Decision (with "All")
 *   Profile edits, Onboarding: none.
 * Website: one row of drop-downs that apply at once. Phone: a "Filters" bottom sheet whose
 * choices apply on "Show results". Every choice goes into the address (server-side filtering).
 */

type FilterKey = "cohort" | "status" | "domain" | "decision";

interface FilterDef {
  key: FilterKey;
  label: string;
  options: { value: string; label: string }[];
  /** True when the drop-down has an "All" choice (empty value). */
  withAll: boolean;
}

/** The drop-downs of one tab. */
export function filtersFor(tab: ApplicationsTab, cohorts: CohortOption[], domains: DomainOption[]): FilterDef[] {
  const cohortOptions = cohorts.map((c) => ({ value: c.id, label: c.name }));
  if (tab === "applications") {
    return [
      { key: "cohort", label: "Cohort", options: cohortOptions, withAll: true },
      { key: "status", label: "Status", options: REVIEW_STATUS_ORDER.map((s) => ({ value: s, label: reviewStatusLabel(s) })), withAll: true },
      { key: "domain", label: "Domain", options: domains, withAll: true },
    ];
  }
  if (tab === "selection-rounds") return [{ key: "cohort", label: "Cohort", options: cohortOptions, withAll: false }];
  if (tab === "final-decision") {
    return [
      { key: "cohort", label: "Cohort", options: cohortOptions, withAll: false },
      { key: "decision", label: "Decision", options: DECISION_FILTERS.map((d) => ({ value: d, label: decisionLabel(d) })), withAll: true },
    ];
  }
  return [];
}

/** The value a drop-down shows: the address value, or the effective cohort for "no All" cohorts. */
function valueOf(def: FilterDef, query: ListQuery, effectiveCohort: string | undefined): string {
  if (def.key === "cohort" && !def.withAll) return query.cohort ?? effectiveCohort ?? "";
  return query[def.key] ?? "";
}

/** How many filters differ from the tab's default (the number on the phone "Filters" button). */
export function activeFilterCount(defs: FilterDef[], query: ListQuery, defaultCohort: string | undefined): number {
  return defs.filter((def) => {
    const value = query[def.key];
    if (!value) return false;
    return def.key === "cohort" && !def.withAll ? value !== defaultCohort : true;
  }).length;
}

/** Website: one row of compact drop-downs (+ "Clear filters" on the Applications tab). */
export function DesktopFilters({
  defs,
  query,
  effectiveCohort,
  onChange,
  onClear,
  showClear,
}: {
  defs: FilterDef[];
  query: ListQuery;
  effectiveCohort: string | undefined;
  onChange: (change: QueryChange) => void;
  onClear: () => void;
  showClear: boolean;
}) {
  const baseId = useId();
  return (
    <div className="hidden lg:flex flex-wrap items-end gap-2 mt-5">
      {defs.map((def) => (
        <div key={def.key} className="flex flex-col gap-1">
          <label htmlFor={`${baseId}-${def.key}`} className="text-label-sm text-text-caption">
            {def.label}
          </label>
          <select
            id={`${baseId}-${def.key}`}
            className={FILTER_SELECT}
            value={valueOf(def, query, effectiveCohort)}
            onChange={(e) => onChange({ [def.key]: e.target.value || undefined })}
          >
            {def.withAll && <option value="">All</option>}
            {def.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ))}
      {showClear && (
        <button type="button" onClick={onClear} className="h-10 px-4 rounded-lg text-label-md text-primary-container hover:bg-primary-soft">
          Clear filters
        </button>
      )}
    </div>
  );
}

/** Phone: "Filters" bottom sheet. Choices are kept locally and applied on "Show results". */
export function FiltersSheet({
  open,
  onClose,
  defs,
  query,
  effectiveCohort,
  onApply,
  onClear,
}: {
  open: boolean;
  onClose: () => void;
  defs: FilterDef[];
  query: ListQuery;
  effectiveCohort: string | undefined;
  onApply: (change: QueryChange) => void;
  onClear: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Filters">
      <SheetForm defs={defs} query={query} effectiveCohort={effectiveCohort} onApply={onApply} onClear={onClear} onClose={onClose} />
    </Modal>
  );
}

function SheetForm({
  defs,
  query,
  effectiveCohort,
  onApply,
  onClear,
  onClose,
}: {
  defs: FilterDef[];
  query: ListQuery;
  effectiveCohort: string | undefined;
  onApply: (change: QueryChange) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  // Draft choices: start from the address, applied together on "Show results".
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(defs.map((d) => [d.key, valueOf(d, query, effectiveCohort)])));

  return (
    <div className="flex flex-col gap-4">
      {defs.map((def) => (
        <Select
          key={def.key}
          label={def.label}
          value={draft[def.key] ?? ""}
          onChange={(e) => setDraft((current) => ({ ...current, [def.key]: e.target.value }))}
          placeholder={def.withAll ? "All" : undefined}
          options={def.options}
        />
      ))}
      <button
        type="button"
        onClick={() => {
          onApply(Object.fromEntries(defs.map((d) => [d.key, draft[d.key] || undefined])));
          onClose();
        }}
        className="h-12 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md"
      >
        Show results
      </button>
      <button
        type="button"
        onClick={() => {
          onClear();
          onClose();
        }}
        className="h-12 rounded-lg text-label-md text-primary-container hover:bg-primary-soft"
      >
        Clear filters
      </button>
    </div>
  );
}
