/**
 * Class lists repeated across the Applications screens (copied from the prototype
 * `applications.html`), kept in one place so every table, card and button matches.
 */

/** White card that holds a website table. */
export const TABLE_CARD = "hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto";
/** Column heading of a website table. */
export const TH = "px-4 py-3 text-label-sm text-text-caption";
/** One cell of a website table. */
export const TD = "px-4 py-4";
/** Mobile card (one per row). Fades up like the prototype rows. */
export const MOBILE_CARD = "bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2 animate-up";

/** Base of the small row buttons (40 px tall on the website, 44 px full width on phones). */
const ROW_BTN = "inline-flex items-center justify-center min-h-10 px-4 rounded-lg text-label-md whitespace-nowrap";
/** Full-width variant for mobile cards. */
export const FULL = "w-full min-h-11 mt-1";
/** Main row action (blue). */
export const ROW_PRIMARY = `${ROW_BTN} bg-primary-container hover:bg-primary-hover text-on-primary`;
/** Other row action (white with a blue border). */
export const ROW_OUTLINE = `${ROW_BTN} border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft`;
/** Switched-off row action. */
export const ROW_DISABLED = `${ROW_BTN} bg-disabled-bg text-disabled-text cursor-not-allowed`;

/** Website filter drop-down (40 px, compact). */
export const FILTER_SELECT =
  "h-10 pl-2 pr-8 rounded-lg border border-outline-variant bg-surface-card text-body-sm focus:outline-hidden focus:border-primary-container focus:ring-2 focus:ring-primary-container/20";
