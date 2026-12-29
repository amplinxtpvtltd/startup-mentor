import type { Metadata } from "next";
import { Step7Form } from "@/components/mentor/onboarding/Step7Form";
import { requireWizard } from "@/lib/mentor/guard";
import { getOnboardingAccount, getOnboardingAnswers } from "@/lib/mentor/onboarding.data";

export const metadata: Metadata = { title: "Onboarding — Upload & submit" };

/** Onboarding step 6 of 6: upload the signed copies and submit (/mentor/onboarding/step-7, Mentor PRD M-14). */
export default async function MentorOnboardingStep7() {
  await requireWizard();
  const [account, answers] = await Promise.all([getOnboardingAccount(), getOnboardingAnswers()]);
  return <Step7Form account={account} answers={answers} />;
}
