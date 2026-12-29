/**
 * One rule for record ids that come from the address or the browser
 * (application, request, cohort, mentor, user, SOP, support message, team member...).
 *
 * Ids are issued by the server (UUIDs or short slugs), so a valid id is only letters,
 * digits, "-" and "_", 1 to 64 characters. Anything else is refused before it reaches
 * the API seam, so odd input (paths, quotes, very long text) never gets near a query.
 * The database still checks that the record exists and that this admin may see it.
 *
 * Every feature used the same pattern before it was merged here (`isSafeId`,
 * `isValidId`, `isRecordId`), so no existing id is refused by this shared rule.
 * Pure function: safe for server pages, server actions and client components.
 */
const RECORD_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** True when `value` is a plain server-issued id (letters, digits, "-" and "_", at most 64). */
export function isRecordId(value: unknown): value is string {
  return typeof value === "string" && RECORD_ID.test(value);
}
