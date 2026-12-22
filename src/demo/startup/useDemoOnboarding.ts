"use client";

/**
 * PROTOTYPE ONLY – remove before release
 *
 * Gives a screen the onboarding progress the demo saved in this browser.
 * Shared by the Dashboard card and the Onboarding page so both always agree.
 *
 * Production: the server sends the progress as page data, and screens refresh
 * (`router.refresh()`) after an upload or submit. Delete this hook.
 */
import type { StartupAccess } from "@/lib/portal/types";
import type { OnboardingProgress } from "@/lib/startup/onboarding";
import { useStoredValue } from "@/lib/useStoredValue";
import { DEMO_ONBOARDING_VERIFIED } from "./onboardingDemo";
import { ONBOARDING_KEY } from "./demoState";

/**
 * The saved progress, or `fallback` when this browser saved none.
 * A startup that is already ONBOARDED with nothing saved shows as "verified".
 */
export function useDemoOnboarding(access: StartupAccess, fallback: OnboardingProgress): OnboardingProgress {
  const saved = useStoredValue<OnboardingProgress | null>(ONBOARDING_KEY, null);
  return saved ?? (access === "ONBOARDED" ? DEMO_ONBOARDING_VERIFIED : fallback);
}
