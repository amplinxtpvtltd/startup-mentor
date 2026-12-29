import type { Metadata } from "next";
import { OnboardingScreen } from "@/components/startup/onboarding/OnboardingScreen";
import { getOnboarding } from "@/lib/startup/onboarding.data";

export const metadata: Metadata = { title: "Onboarding" };

/**
 * Startup onboarding (/startup/onboarding, PRD S-11): download, sign and upload the
 * two agreements, then AmpliNxt verifies them and opens full access.
 * Before the startup is SELECTED the screen shows a "closed" message.
 */
export default async function StartupOnboardingPage() {
  const data = await getOnboarding();
  return <OnboardingScreen data={data} />;
}
