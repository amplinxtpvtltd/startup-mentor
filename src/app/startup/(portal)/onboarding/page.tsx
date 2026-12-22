import type { Metadata } from "next";
import { OnboardingScreen } from "@/components/startup/onboarding/OnboardingScreen";
import { getOnboarding } from "@/lib/startup/onboarding";

export const metadata: Metadata = { title: "Onboarding" };

/**
 * Startup onboarding (/startup/onboarding, PRD S-11): download, sign and upload the
 * two agreements, then AmpliNxt verifies them and opens full access.
 * PRODUCTION: redirect to the dashboard when the startup's access state is below SELECTED.
 */
export default async function StartupOnboardingPage() {
  const data = await getOnboarding();
  return <OnboardingScreen data={data} />;
}
