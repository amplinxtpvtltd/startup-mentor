/** Small converters for values that come from the database. */

/** Milliseconds (UTC) from a database timestamp or date; 0 when it is empty. */
export function toMs(value: string | null | undefined): number {
  return value ? Date.parse(value) : 0;
}
