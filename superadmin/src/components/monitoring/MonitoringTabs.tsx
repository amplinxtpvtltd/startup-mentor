"use client";

/**
 * Monitoring tab bar: Startups · Mentors · Session feedback (prototype `monitoring.html`).
 *
 * "Startups" has no designed screen yet, so it is shown greyed and cannot be chosen (aria-disabled),
 * exactly as in the prototype. The shared `Tabs` has no disabled item, hence this small local bar
 * with the same look and keyboard rules (Left / Right move between the working tabs).
 * Changing tab replaces the address (`?tab=…`) and drops the other tab's filters.
 */
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { monitoringHref, type MonitoringTab } from "./query";

export const MONITORING_PANEL_ID = "monitoring-panel";

const TABS: ReadonlyArray<{ value: MonitoringTab | null; label: string }> = [
  { value: null, label: "Startups" },
  { value: "mentors", label: "Mentors" },
  { value: "session-feedback", label: "Session feedback" },
];

/** One-line hint under the tabs. Session feedback has its info banner instead. */
const HINTS: Record<MonitoringTab, string | null> = {
  mentors: "Check each mentor\u2019s startups, sessions and feedback.",
  "session-feedback": null,
};

export function MonitoringTabs({ tab }: { tab: MonitoringTab }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const working = TABS.filter((t): t is { value: MonitoringTab; label: string } => t.value !== null);

  /** Opens another tab (server loads its data). */
  function go(next: MonitoringTab) {
    if (next === tab) return;
    startTransition(() => router.replace(monitoringHref({ tab: next })));
  }

  /** Left / Right arrows move between the working tabs. */
  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = working.findIndex((t) => t.value === tab);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = working[(index + step + working.length) % working.length];
    if (next) {
      go(next.value);
      document.getElementById(`monitoring-tab-${next.value}`)?.focus();
    }
  }

  const hint = HINTS[tab];

  return (
    <>
      <div
        role="tablist"
        aria-label="Monitoring sections"
        aria-busy={pending}
        className="mt-5 flex gap-1 border-b border-border-subtle overflow-x-auto"
        style={{ scrollbarWidth: "none" }}
      >
        {TABS.map((t) => {
          if (t.value === null) {
            return (
              <span
                key={t.label}
                role="tab"
                aria-disabled="true"
                aria-selected={false}
                className="px-4 h-11 -mb-px border-b-2 border-transparent text-label-md whitespace-nowrap inline-flex items-center text-text-caption/70 cursor-not-allowed"
              >
                {t.label}
              </span>
            );
          }
          const selected = t.value === tab;
          const value = t.value;
          return (
            <button
              key={t.label}
              id={`monitoring-tab-${value}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={MONITORING_PANEL_ID}
              tabIndex={selected ? 0 : -1}
              onClick={() => go(value)}
              onKeyDown={onKeyDown}
              className={`px-4 h-11 -mb-px border-b-2 text-label-md whitespace-nowrap transition-colors ${
                selected ? "border-primary-container text-primary-container" : "border-transparent text-text-caption hover:text-on-surface"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {hint && <p className="text-label-md lg:text-body-md text-primary-container mt-3">{hint}</p>}
    </>
  );
}
