/**
 * Dashboard actions that a button in the browser calls.
 *
 * They are kept apart from `dashboard.ts` because that file reads the login cookies on the
 * server; importing it from a browser component makes the build fail.
 */
import { notConnected } from "@/lib/backend";

/** Records that the startup will attend the Primary Round. */
// Not connected yet: call the `confirm_round_attendance` database function with the round's id.
export async function confirmPrimaryRoundAttendance(): Promise<void> {
  return notConnected("confirmPrimaryRoundAttendance");
}
