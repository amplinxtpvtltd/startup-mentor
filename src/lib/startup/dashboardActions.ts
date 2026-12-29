/**
 * Dashboard actions that a button in the browser calls.
 *
 * They are kept apart from `dashboard.ts` because that file reads the login cookies on the
 * server; importing it from a browser component makes the build fail.
 */
import { createClient } from "@/lib/supabase/client";
import { confirmAttendance } from "./application";

/** Records that the startup will attend its scheduled Primary Round. */
export async function confirmPrimaryRoundAttendance(): Promise<void> {
  const { data, error } = await createClient()
    .from("my_selection_rounds")
    .select("id")
    .eq("round", "primary")
    .eq("status", "scheduled")
    .order("starts_at", { ascending: false })
    .limit(1)
    .single();
  if (error) throw error;
  await confirmAttendance(data.id);
}
