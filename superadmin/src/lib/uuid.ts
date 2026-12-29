/**
 * True when `value` looks like a database id (UUID). The database answers any other text with an
 * error, so a mistyped address would show "Something went wrong" instead of "not found".
 */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
