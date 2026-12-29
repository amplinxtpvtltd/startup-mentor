"use client";

/**
 * Mobile "Filters" button with a count of the filters that differ from the default
 * (prototypes `support.html`, `reports-settings.html`). It opens a bottom sheet (the shared
 * `Modal`) where the filters are applied with "Apply". Hidden on the website (`lg:hidden`),
 * where the filters sit inline above the list.
 *
 * Used by the Support inbox and the Reports / Audit log tabs.
 */
import { Icon } from "./Icon";

export function FiltersButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={count > 0 ? `Filters, ${count} applied` : "Filters"}
      className="lg:hidden mt-5 h-11 px-4 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md inline-flex items-center gap-1.5"
    >
      <Icon name="tune" size={18} />
      Filters
      {/* The count is in the button's name above; the visible bubble is decoration. */}
      {count > 0 && (
        <span aria-hidden="true" className="min-w-5 h-5 px-1.5 rounded-full bg-primary-container text-on-primary text-[11px] font-bold inline-flex items-center justify-center">
          {count}
        </span>
      )}
    </button>
  );
}
