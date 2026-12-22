"use client";

/**
 * PROTOTYPE ONLY – remove before release
 *
 * Gives a screen the profile, the pending requests and the last-saved time that
 * this browser saved (the demo has no server). Falls back to what the server
 * sent. Shared by the Profile page and the Profile edit page.
 *
 * Production: the server sends these as page data and screens refresh after a save.
 */
import type { PendingChange, ProfileData, StartupProfile } from "@/lib/startup/profile";
import { useStoredValue } from "@/lib/useStoredValue";
import { PENDING_KEY, PROFILE_KEY, SAVED_AT_KEY } from "./profileDemo";

export function useDemoProfile(
  data: ProfileData,
  /** The sample request the Edit page shows when nothing was saved, so the amber banner design is visible. */
  sampleWhenEmpty: PendingChange[] = [],
): { profile: StartupProfile; pending: PendingChange[]; savedAt: number | undefined } {
  const profile = useStoredValue<StartupProfile | null>(PROFILE_KEY, null);
  const pending = useStoredValue<PendingChange[] | null>(PENDING_KEY, null);
  const savedAt = useStoredValue<number | null>(SAVED_AT_KEY, null);
  return { profile: profile ?? data.profile, pending: pending ?? (data.pending.length > 0 ? data.pending : sampleWhenEmpty), savedAt: savedAt ?? data.savedAt };
}
