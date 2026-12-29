"use server";

/**
 * Cohorts: server actions (SA-12, Superadmin PRD §6.2, §8, §9).
 *
 * Every action:
 *  1. checks the role first (`requireSection("cohorts")` + `canEdit`; Super Admin only);
 *  2. re-checks every input here, because the browser checks can be skipped;
 *  3. calls the database function through `safeAction`; the database enforces the unique
 *     name, start < end, seats ≥ 1, one default only and "a disabled cohort can't be
 *     default" again, atomically, and writes the audit row;
 *  4. refreshes the Cohorts page and the Dashboard (cohort card).
 */
import { revalidatePath } from "next/cache";
import { checkCohort } from "@/components/cohorts/rules";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { safeAction, type ActionResult } from "@/lib/backend";
import { saveCohort, setCohortDefault, setCohortStatus, type CohortOutcome } from "@/lib/cohorts";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";

const NO_PERMISSION = "You do not have permission to do this.";

/** Plain string from an unknown field (the browser can send anything). */
function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Short, safe message per database outcome; `name_taken` is tied to the name field. */
function outcomeResult(outcome: Exclude<CohortOutcome, "ok">): ActionResult {
  switch (outcome) {
    case "not_found":
      return { ok: false, message: "This cohort was not found. Refresh the page." };
    case "name_taken":
      return { ok: false, message: "Check the highlighted fields.", fieldErrors: { name: "A cohort with this name already exists." } };
    case "disabled_cannot_be_default":
      return { ok: false, message: "A disabled cohort can't be the default cohort." };
  }
}

/** Refresh every page that shows cohorts. */
function refresh(): void {
  revalidatePath(adminRoutes.cohorts);
  revalidatePath(adminRoutes.dashboard);
}

/** Create (no id) or edit a cohort (pop-up 10a / 10b). */
export async function saveCohortAction(input: {
  id: string | null;
  name: string;
  startDate: string;
  endDate: string;
  seats: string;
  isDefault: boolean;
}): Promise<ActionResult> {
  const session = await requireSection("cohorts");
  if (!canEdit(session.role, "cohorts")) return { ok: false, message: NO_PERMISSION };

  const id = input?.id ?? null;
  if (id !== null && !isRecordId(id)) return outcomeResult("not_found");

  const values = { name: str(input?.name), startDate: str(input?.startDate), endDate: str(input?.endDate), seats: str(input?.seats) };
  // Unique name is checked by the database (case-insensitive unique index) → `name_taken`.
  const errors = checkCohort(values, []);
  if (Object.keys(errors).length > 0) {
    const fieldErrors: Record<string, string> = {};
    for (const [key, message] of Object.entries(errors)) if (message) fieldErrors[key] = message;
    return { ok: false, message: "Check the highlighted fields.", fieldErrors };
  }

  const saved = await safeAction("saveCohort", () =>
    saveCohort(id, {
      name: values.name.trim(),
      startDate: values.startDate,
      endDate: values.endDate,
      seats: Number(values.seats.trim()),
      isDefault: input?.isDefault === true,
    }),
  );
  if (!saved.ok) return saved;
  if (saved.data !== "ok") return outcomeResult(saved.data);

  refresh();
  return { ok: true, data: undefined };
}

/** Set as default (clears the old default) or Clear default. */
export async function setCohortDefaultAction(input: { id: string; on: boolean }): Promise<ActionResult> {
  const session = await requireSection("cohorts");
  if (!canEdit(session.role, "cohorts")) return { ok: false, message: NO_PERMISSION };
  if (!isRecordId(input?.id) || typeof input?.on !== "boolean") return outcomeResult("not_found");
  const { id, on } = input;

  const saved = await safeAction("setCohortDefault", () => setCohortDefault(id, on));
  if (!saved.ok) return saved;
  if (saved.data !== "ok") return outcomeResult(saved.data);

  refresh();
  return { ok: true, data: undefined };
}

/** Disable (pop-up 10c) or Enable a cohort. Disabling also clears the default tag (database). */
export async function setCohortStatusAction(input: { id: string; status: "open" | "disabled" }): Promise<ActionResult> {
  const session = await requireSection("cohorts");
  if (!canEdit(session.role, "cohorts")) return { ok: false, message: NO_PERMISSION };
  if (!isRecordId(input?.id) || (input?.status !== "open" && input?.status !== "disabled")) return outcomeResult("not_found");
  const { id, status } = input;

  const saved = await safeAction("setCohortStatus", () => setCohortStatus(id, status));
  if (!saved.ok) return saved;
  if (saved.data !== "ok") return outcomeResult(saved.data);

  refresh();
  return { ok: true, data: undefined };
}
