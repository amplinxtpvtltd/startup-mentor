"use client";

/**
 * List footer for lists paged on the server: "Showing 21–40 of 53" + Previous / Next,
 * with an optional "Rows" choice (prototype `users.html` footer).
 *
 * Used by every paged list (Users, Mentors, Applications, Requests, Monitoring, Support,
 * Audit log). The page number lives in the address, so the parent says how to move:
 *  - `hrefFor(page)` → Previous / Next are links (each page has its own address);
 *  - `onPage(page)`  → Previous / Next are buttons; the parent updates `?page=` and the
 *    server loads that page. `disabled` locks them while that load runs.
 *
 * Hidden when everything fits on one page and there is no "Rows" choice to show.
 * Unavailable steps: buttons are greyed out (disabled); links are left out (a link
 * cannot be disabled, and a dead link would go nowhere).
 */
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Icon } from "./Icon";

/** Look shared by both steps (44 px tap target, white with a light border, as the prototype). */
const STEP_CLASS =
  "h-11 px-4 rounded-lg border border-border-subtle bg-surface-card text-label-md text-on-surface hover:bg-surface-container-low inline-flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed";

type Navigate =
  /** Address of a given page number (keeps the current tab and filters). */
  | { hrefFor: (page: number) => string; onPage?: never }
  /** Moves to a page (the parent puts it into the address). */
  | { onPage: (page: number) => void; hrefFor?: never };

export function Pager({
  page,
  pageSize,
  total,
  label = "Pages",
  disabled = false,
  sizes,
  onSize,
  ...navigate
}: Navigate & {
  /** 1-based current page. */
  page: number;
  /** Rows per page. */
  pageSize: number;
  /** Rows matching the filters, across all pages. */
  total: number;
  /** Name for screen readers, e.g. "Mentors pages". */
  label?: string;
  /** True while the next page is loading (button mode only). */
  disabled?: boolean;
  /** Rows-per-page options; leave out (with `onSize`) to hide the choice. */
  sizes?: readonly number[];
  onSize?: (size: number) => void;
}) {
  const sizeId = useId();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const sizeChoice = sizes && onSize;
  // Nothing to page and nothing to choose: no footer. A stale `?page=` beyond the end still
  // shows the footer, so the person can step back.
  if (pages <= 1 && page <= 1 && !sizeChoice) return null;

  const from = Math.min(total, (page - 1) * pageSize + 1);
  const to = Math.min(total, page * pageSize);
  const canBack = page > 1;
  const canForward = page < pages;

  /** One step (Previous or Next) as a link or a button, depending on the mode. */
  function step(target: number, enabled: boolean, children: ReactNode) {
    if (navigate.hrefFor) {
      return enabled ? (
        <Link href={navigate.hrefFor(target)} className={STEP_CLASS}>
          {children}
        </Link>
      ) : null;
    }
    return (
      <button type="button" className={STEP_CLASS} disabled={disabled || !enabled} onClick={() => navigate.onPage?.(target)}>
        {children}
      </button>
    );
  }

  return (
    <nav aria-label={label} className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <p className="text-body-sm text-on-surface-variant tabular-nums" aria-live="polite">
        {total > 0 ? `Showing ${from}–${to} of ${total}` : ""}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {/* Rows per page (Users list): the parent puts the new size into the address. */}
        {sizeChoice && (
          <>
            <label htmlFor={sizeId} className="text-body-sm text-on-surface-variant">
              Rows
            </label>
            <select
              id={sizeId}
              value={pageSize}
              disabled={disabled}
              onChange={(event) => onSize(Number(event.target.value))}
              className="h-11 px-2 rounded-lg border border-outline-variant bg-surface-card text-body-sm focus:outline-hidden focus:border-primary-container"
            >
              {sizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </>
        )}
        {step(
          page - 1,
          canBack,
          <>
            <Icon name="chevron_left" size={18} />
            Previous
          </>,
        )}
        {step(
          page + 1,
          canForward,
          <>
            Next
            <Icon name="chevron_right" size={18} />
          </>,
        )}
      </div>
    </nav>
  );
}
