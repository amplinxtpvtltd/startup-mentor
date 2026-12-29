/**
 * Runs one decision of the Applications area inside a server action. Server-only.
 *
 *  - saved ("ok")            -> { ok: true }
 *  - refused by the database -> { ok: false } with the sentence for that refusal
 *  - failed                  -> { ok: false } with the generic message (`safeAction` logs the reason)
 */
import { safeAction, type ActionResult } from "@/lib/backend";
import { OUTCOME_MESSAGE } from "./rules";
import type { Outcome } from "./types";

export async function runDecision(what: string, run: () => Promise<Outcome>): Promise<ActionResult> {
  const result = await safeAction(what, run);
  if (!result.ok) return result;
  return result.data === "ok" ? { ok: true, data: undefined } : { ok: false, message: OUTCOME_MESSAGE[result.data] };
}
