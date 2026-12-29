"use client";

import { useId, type ReactNode } from "react";

/**
 * Underlined tabs ("Upcoming / Past", "Active / Ended") with optional counts.
 *
 * Controlled: the page keeps the chosen tab in its state (or in the address, e.g.
 * `?tab=past`, so a refresh and a shared link keep it) and renders the matching
 * content. Left / Right arrow keys move between tabs.
 *
 * `panelId` ties the tab bar to the panel the page renders, for screen readers:
 *   <Tabs … panelId="req-panel" />   …   <div id="req-panel" role="tabpanel">…</div>
 */
export function Tabs<T extends string>({
  label,
  items,
  value,
  onChange,
  panelId,
}: {
  /** Name of the tab bar for screen readers, e.g. "Sessions". */
  label: string;
  items: ReadonlyArray<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  panelId?: string;
}): ReactNode {
  const baseId = useId();

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const forward = event.key === "ArrowRight";
    const backward = event.key === "ArrowLeft";
    if (!forward && !backward) return;
    event.preventDefault();
    const next = items[(index + (forward ? 1 : -1) + items.length) % items.length];
    if (!next) return;
    onChange(next.value);
    document.getElementById(`${baseId}-${next.value}`)?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className="flex gap-1 border-b border-border-subtle overflow-x-auto" style={{ scrollbarWidth: "none" }}>
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            id={`${baseId}-${item.value}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`px-4 h-11 -mb-px border-b-2 text-label-md whitespace-nowrap transition-colors ${
              selected
                ? "border-primary-container text-primary-container"
                : "border-transparent text-text-caption hover:text-on-surface"
            }`}
          >
            {item.label}
            {item.count !== undefined && (
              <span className={`ml-1.5 px-1.5 rounded-full text-label-sm ${selected ? "bg-surface-container-high" : "bg-surface-container"}`}>
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
