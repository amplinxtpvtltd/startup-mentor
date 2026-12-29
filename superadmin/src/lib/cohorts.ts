/**
 * Cohorts (SA-12, Superadmin PRD §6.2, §8, §9) — API seam. Server-only: call these
 * functions from the server page and server actions only.
 *
 * Browser-safe form rules live in `src/components/cohorts/rules.ts`.
 *
 * Data: database functions `admin_list_cohorts`, `admin_save_cohort`, `admin_set_cohort_default` and
 * `admin_set_cohort_status` (Super Admin only, each change writes its audit row). The database keeps names
 * unique (any letter case), start before end, one default at most, and never a disabled default.
 * Applications already in a disabled cohort continue (PRD open question 7).
 */
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import type { CohortStatus } from "@/lib/status";

/** A calendar date "YYYY-MM-DD" (no time, no time zone: cohort windows are whole days). */
export type IsoDate = string;

export interface Cohort {
  id: string;
  name: string;
  /** Application window. */
  startDate: IsoDate;
  endDate: IsoDate;
  seats: number;
  /** Applications received in this cohort. */
  applications: number;
  status: CohortStatus;
  isDefault: boolean;
}

/** What the create / edit form sends, after the server checked it. */
export interface CohortInput {
  name: string;
  startDate: IsoDate;
  endDate: IsoDate;
  seats: number;
  /** Wanted default state: true = make it the default (the old default is cleared), false = not default. */
  isDefault: boolean;
}

/**
 * Result code of a cohort change. Anything else (network, SQL) is thrown and turned
 * into the generic message by `safeAction`.
 *   ok                          saved and audited
 *   not_found                   no such cohort
 *   name_taken                  another cohort already uses this name (any case)
 *   disabled_cannot_be_default  a disabled cohort cannot be the default
 */
export type CohortOutcome = "ok" | "not_found" | "name_taken" | "disabled_cannot_be_default";

/** Every cohort, in display order (default, open, disabled). */
export async function listCohorts(): Promise<Cohort[]> {
  const rows = must("admin_list_cohorts", await (await createClient()).rpc("admin_list_cohorts")) as {
    id: string; name: string; start_date: string; end_date: string; seats: number; status: CohortStatus; is_default: boolean; applications: number;
  }[];
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    startDate: c.start_date,
    endDate: c.end_date,
    seats: c.seats,
    applications: c.applications,
    status: c.status,
    isDefault: c.is_default,
  }));
}

/** Create (id null) or edit a cohort. */
export async function saveCohort(id: string | null, input: CohortInput): Promise<CohortOutcome> {
  const supabase = await createClient();
  return must("admin_save_cohort", await supabase.rpc("admin_save_cohort", {
    p_id: id, p_name: input.name, p_start: input.startDate, p_end: input.endDate, p_seats: input.seats, p_is_default: input.isDefault,
  })) as CohortOutcome;
}

/** Make a cohort the default (clearing the old one) or clear its default tag. */
export async function setCohortDefault(id: string, on: boolean): Promise<CohortOutcome> {
  return must("admin_set_cohort_default", await (await createClient()).rpc("admin_set_cohort_default", { p_id: id, p_on: on })) as CohortOutcome;
}

/** Disable or enable a cohort. Disabling also clears its default tag. */
export async function setCohortStatus(id: string, status: CohortStatus): Promise<CohortOutcome> {
  return must("admin_set_cohort_status", await (await createClient()).rpc("admin_set_cohort_status", { p_id: id, p_status: status })) as CohortOutcome;
}
