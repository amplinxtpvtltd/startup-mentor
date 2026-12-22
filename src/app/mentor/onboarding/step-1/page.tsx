import type { Metadata } from "next";
import { Step1Form } from "@/components/mentor/onboarding/Step1Form";
import { getOnboardingAccount } from "@/lib/mentor/onboarding";

export const metadata: Metadata = { title: "Onboarding — Personal details" };

/** Onboarding step 1 of 6: Personal details (/mentor/onboarding/step-1, Mentor PRD M-09). `?demo=errors` is PROTOTYPE ONLY – remove before release. */
export default async function MentorOnboardingStep1({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  const account = await getOnboardingAccount();
  // PRODUCTION: pass the mentor's saved draft from the server; the demo reads it in the browser.
  return <Step1Form account={account} serverDraft={null} demoErrors={demo === "errors"} />;
}
