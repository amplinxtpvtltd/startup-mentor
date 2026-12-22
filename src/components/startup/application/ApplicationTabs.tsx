"use client";

import { useRef, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";

export type ApplicationTabId = "track" | "rounds" | "decision";

/**
 * The three tabs of Application & Selection: Track application, Selection rounds
 * (with "2/2" rounds done) and Final decision (with a lock while it is not published).
 *
 * Phones: a pill-shaped switch with short words (Track · Rounds · Decision).
 * Tablet and up: underlined tabs with the long words.
 * Keyboard: Left / Right arrows move between tabs. Only the open tab is in the Tab order.
 */
const TABS: Array<{ id: ApplicationTabId; short: string; long: string }> = [
  { id: "track", short: "Track", long: "Track application" },
  { id: "rounds", short: "Rounds", long: "Selection rounds" },
  { id: "decision", short: "Decision", long: "Final decision" },
];

export function ApplicationTabs({
  value,
  onChange,
  panelId,
  roundsDone,
  roundsTotal,
  decisionLocked,
}: {
  value: ApplicationTabId;
  onChange: (tab: ApplicationTabId) => void;
  panelId: string;
  roundsDone: number;
  roundsTotal: number;
  decisionLocked: boolean;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const nextIndex = (index + step + TABS.length) % TABS.length;
    const next = TABS[nextIndex];
    if (!next) return;
    onChange(next.id);
    refs.current[nextIndex]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Application sections"
      className="flex sm:gap-6 p-1 sm:p-0 rounded-xl sm:rounded-none bg-surface-container-low sm:bg-transparent sm:border-b sm:border-border-subtle"
    >
      {TABS.map((tab, index) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`application-tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`flex-1 sm:flex-none h-10 sm:h-11 px-2 sm:px-1 rounded-lg sm:rounded-none text-label-md flex items-center justify-center gap-1.5 ${
              selected
                ? "text-primary-container bg-white shadow-sm sm:bg-transparent sm:shadow-[inset_0_-3px_0_var(--color-primary-container)]"
                : "text-text-caption hover:text-on-surface"
            }`}
          >
            <span className="sm:hidden">{tab.short}</span>
            <span className="hidden sm:inline">{tab.long}</span>
            {tab.id === "rounds" && (
              <span className="px-1.5 py-0.5 rounded-full bg-surface-container text-primary-container text-label-sm">
                {roundsDone}/{roundsTotal}
              </span>
            )}
            {tab.id === "decision" && decisionLocked && <Icon name="lock" size={16} />}
          </button>
        );
      })}
    </div>
  );
}
