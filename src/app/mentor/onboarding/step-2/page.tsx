import type { Metadata } from "next";
import { Step2Form } from "@/components/mentor/onboarding/Step2Form";
import { getOnboardingAccount } from "@/lib/mentor/onboarding";

export const metadata: Metadata = { title: "Onboarding — Professional details" };

/** Onboarding step 2 of 6: Professional details (/mentor/onboarding/step-2, Mentor PRD M-10). `?demo=errors` is PROTOTYPE ONLY – remove before release. */
export default async function MentorOnboardingStep2({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  const account = await getOnboardingAccount();
  // PRODUCTION: pass the mentor's saved draft from the server; the demo reads it in the browser.
  return <Step2Form account={account} serverDraft={null} demoErrors={demo === "errors"} />;
}
