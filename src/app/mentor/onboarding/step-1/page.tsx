import type { Metadata } from "next";
import { Step1Form } from "@/components/mentor/onboarding/Step1Form";
import { getOnboardingAccount } from "@/lib/mentor/onboarding";

export const metadata: Metadata = { title: "Onboarding — Personal details" };

/** Onboarding step 1 of 6: Personal details (/mentor/onboarding/step-1, Mentor PRD M-09). */
export default async function MentorOnboardingStep1() {
  const account = await getOnboardingAccount();
  // PRODUCTION: pass the mentor's saved draft from the server (null until the draft loader is connected).
  return <Step1Form account={account} serverDraft={null} />;
}
