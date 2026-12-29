/**
 * Cohorts: shared form rules used by BOTH the pop-up (fast feedback) and the server
 * action (the real check). No server-only code here, so client components can import it.
 *
 * Rules (Superadmin PRD §6.2, §8): name required and unique (case-insensitive), start
 * date before end date, seats a whole number of 1 or more. The database repeats each one.
 */
import type { IsoDate } from "@/lib/cohorts";

export const NAME_MAX = 60;
/** Upper bound for seats (sanity check against typos; real cohorts are far smaller). */
export const SEATS_MAX = 10_000;

/** True for a real calendar date written "YYYY-MM-DD" (rejects 2026-02-31). */
export function isIsoDate(value: string): value is IsoDate {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** "2026-01-01" → "Jan 2026" (cohorts are shown by month, as the prototype). */
export function monthYear(value: IsoDate): string {
  if (!isIsoDate(value)) return value;
  return new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}

/** "Jan 2026 – Jun 2026" */
export function windowText(start: IsoDate, end: IsoDate): string {
  return `${monthYear(start)} – ${monthYear(end)}`;
}

/** Form values as typed (seats stays text until checked). */
export interface CohortFormValues {
  name: string;
  startDate: string;
  endDate: string;
  seats: string;
}

// Type alias (not an interface) so it fits a field → message map.
export type CohortErrors = {
  name?: string;
  dates?: string;
  seats?: string;
};

/**
 * Checks the create / edit form. `otherNames` = names of the OTHER cohorts (for the
 * unique-name check; the server passes none and relies on the database's unique index).
 */
export function checkCohort(values: CohortFormValues, otherNames: readonly string[]): CohortErrors {
  const errors: CohortErrors = {};
  const name = values.name.trim();
  if (!name) errors.name = "Enter a cohort name.";
  else if (name.length > NAME_MAX) errors.name = `Keep the name to ${NAME_MAX} characters or fewer.`;
  else if (otherNames.some((other) => other.trim().toLowerCase() === name.toLowerCase())) errors.name = "A cohort with this name already exists.";

  if (!isIsoDate(values.startDate) || !isIsoDate(values.endDate)) errors.dates = "Choose a start and end date.";
  // ISO dates compare correctly as text.
  else if (values.endDate <= values.startDate) errors.dates = "End date must be after start date.";

  const seatsText = values.seats.trim();
  const seats = Number(seatsText);
  if (!/^\d+$/.test(seatsText) || !Number.isInteger(seats) || seats < 1) errors.seats = "Enter seats as a whole number of 1 or more.";
  else if (seats > SEATS_MAX) errors.seats = `Enter ${SEATS_MAX.toLocaleString("en-IN")} seats or fewer.`;
  return errors;
}
