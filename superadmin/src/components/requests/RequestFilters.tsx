"use client";

/**
 * The five inbox filters (Status, Date, Startup, Mentor, Investor) + "Clear filters"
 * (prototype `requests.html`, SA-01).
 *
 * ONE set of controls used in two places by `RequestsInbox`:
 *  - website (lg): an inline bar above the table (`layout="bar"`);
 *  - mobile: inside the "Filters" bottom sheet (`layout="sheet"`).
 * Each change is applied at once (the address changes and the server sends the new list).
 */
import { Select } from "@/components/ui/Select";
import type { NamedRef, RequestInbox, RequestQuery } from "@/lib/requests";
import { DATE_OPTIONS, statusOptionsFor } from "./rules";

/** The filter fields this component can change. */
export type FilterPatch = Partial<Pick<RequestQuery, "status" | "days" | "startupId" | "mentorId" | "investorId">>;

/** Names → drop-down options (value = id, so names never travel in the address). */
function toOptions(list: NamedRef[]): { value: string; label: string }[] {
  return list.map((item) => ({ value: item.id, label: item.name }));
}

export function RequestFilters({
  query,
  options,
  layout,
  onChange,
  onClear,
}: {
  query: RequestQuery;
  options: RequestInbox["filterOptions"];
  layout: "bar" | "sheet";
  onChange: (patch: FilterPatch) => void;
  onClear: () => void;
}) {
  // Website: compact selects side by side. Sheet: full-width, stacked.
  const wrap = layout === "bar" ? "flex flex-wrap items-end gap-3" : "flex flex-col gap-4";
  const cell = layout === "bar" ? "min-w-[150px]" : "";
  // Shared `.field` look (via `Select`); a little shorter on the website filter bar.
  const field = "lg:h-10";

  return (
    <div role="group" aria-label="Filters" className={wrap}>
      <div className={cell}>
        <Select
          label="Status"
          className={field}
          placeholder="All"
          options={statusOptionsFor(query.tab)}
          value={query.status ?? ""}
          onChange={(e) => onChange({ status: e.target.value || null })}
        />
      </div>
      <div className={cell}>
        <Select
          label="Date"
          className={field}
          placeholder="Any time"
          options={DATE_OPTIONS}
          value={query.days ? String(query.days) : ""}
          onChange={(e) => onChange({ days: e.target.value === "7" ? 7 : e.target.value === "30" ? 30 : null })}
        />
      </div>
      <div className={cell}>
        <Select
          label="Startup"
          className={field}
          placeholder="All"
          options={toOptions(options.startups)}
          value={query.startupId ?? ""}
          onChange={(e) => onChange({ startupId: e.target.value || null })}
        />
      </div>
      <div className={cell}>
        <Select
          label="Mentor"
          className={field}
          placeholder="All"
          options={toOptions(options.mentors)}
          value={query.mentorId ?? ""}
          onChange={(e) => onChange({ mentorId: e.target.value || null })}
        />
      </div>
      <div className={cell}>
        <Select
          label="Investor"
          className={field}
          placeholder="All"
          options={toOptions(options.investors)}
          value={query.investorId ?? ""}
          onChange={(e) => onChange({ investorId: e.target.value || null })}
        />
      </div>
      <button type="button" onClick={onClear} className="h-11 lg:h-10 px-4 rounded-lg text-label-md text-primary-container hover:bg-primary-soft">
        Clear filters
      </button>
    </div>
  );
}
