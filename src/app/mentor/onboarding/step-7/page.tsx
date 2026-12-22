import type { Metadata } from "next";
import { Step7Form } from "@/components/mentor/onboarding/Step7Form";
import { getOnboardingAccount } from "@/lib/mentor/onboarding";

export const metadata: Metadata = { title: "Onboarding — Upload & submit" };

/** Onboarding step 6 of 6: upload the signed copies and submit (/mentor/onboarding/step-7, Mentor PRD M-14). `?demo=errors` is PROTOTYPE ONLY – remove before release. */
export default async function MentorOnboardingStep7({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  const account = await getOnboardingAccount();
  return <Step7Form account={account} demoErrors={demo === "errors"} />;
}
