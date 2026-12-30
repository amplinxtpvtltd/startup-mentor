import type { Metadata } from "next";
import { Step2Form } from "@/components/mentor/onboarding/Step2Form";
import { requireWizard } from "@/lib/mentor/guard";
import { getOnboardingAccount, getOnboardingAnswers } from "@/lib/mentor/onboarding.data";

export const metadata: Metadata = { title: "Onboarding — Professional details" };

/** Onboarding step 2 of 7: Professional details (/mentor/onboarding/step-2, Mentor PRD M-10). */
export default async function MentorOnboardingStep2() {
  await requireWizard();
  const [account, answers] = await Promise.all([getOnboardingAccount(), getOnboardingAnswers()]);
  return <Step2Form account={account} serverDraft={answers.saved.step2 ? answers.step2 : null} />;
}
