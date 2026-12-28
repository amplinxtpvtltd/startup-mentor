/**
 * One shared rule for "this data function is not connected to Supabase yet".
 *
 * The demo data has been removed from the app. Every function that used to read or
 * write demo data now calls `notConnected("functionName")` until its real Supabase
 * code is written. That way:
 *  - nothing shows fake data, and nothing is silently pretended to be saved;
 *  - the app still compiles, and each unfinished spot is easy to find by searching
 *    for `notConnected(` (replace each one with the real query / server function);
 *  - the existing error screens ("Something went wrong") are what the person sees.
 */

/** Thrown by a data function that has no real backend code yet. */
export class NotConnectedError extends Error {
  readonly name = "NotConnectedError";

  constructor(what: string) {
    super(`Not connected to the backend yet: ${what}`);
  }
}

/** Use as the whole body of an unfinished data function: `return notConnected("getStartupProfile");` */
export function notConnected(what: string): never {
  throw new NotConnectedError(what);
}
