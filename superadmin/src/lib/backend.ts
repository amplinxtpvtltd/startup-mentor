/**
 * One shared rule for "this data function is not connected to the backend yet".
 *
 * The Superadmin panel has NO demo data (production build). Every data function in
 * `src/lib/**` is the "API seam": its types and signature are final, and its body
 * calls `notConnected("functionName")` until the real Supabase / Edge Function code
 * is written. That way:
 *  - nothing shows fake data, and nothing is silently pretended to be saved;
 *  - the app compiles, and each unfinished spot is found by searching `notConnected(`;
 *  - the route's `error.tsx` ("Something went wrong, try again") is what people see.
 *
 * Each seam file starts with a "Backend contract" comment: the table / view / RPC to
 * call and the rule the server must enforce (RLS, role, audit row).
 */

/** Thrown by a data function that has no real backend code yet. */
export class NotConnectedError extends Error {
  readonly name = "NotConnectedError";

  constructor(what: string) {
    super(`Not connected to the backend yet: ${what}`);
  }
}

/** Use as the whole body of an unfinished data function: `return notConnected("getDashboard");` */
export function notConnected(what: string): never {
  throw new NotConnectedError(what);
}

/**
 * Result of a server action (form submit, Accept / Reject...).
 * Actions never throw raw errors to the browser: they return a short, safe message.
 * `fieldErrors` ties messages to form fields (key = field name).
 */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

/** The message shown when the backend failed for a reason the person cannot fix. */
export const GENERIC_ERROR = "Something went wrong. Please try again.";

/**
 * Runs a seam call inside a server action and turns any thrown error into a safe
 * `ActionResult`. The real error is logged on the server only (never sent to the
 * browser, which could leak table names or stack traces).
 */
export async function safeAction<T>(what: string, run: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    // Server log only. Go-live: send to the central log with the request id (System Design §11).
    console.error(`[action] ${what} failed:`, error instanceof Error ? error.message : error);
    return { ok: false, message: GENERIC_ERROR };
  }
}
