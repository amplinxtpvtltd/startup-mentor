import type { Metadata } from "next";
import { Step1Form } from "@/components/mentor/onboarding/Step1Form";
import { requireWizard } from "@/lib/mentor/guard";
import { getMentorPhotoUrl, getOnboardingAccount, getOnboardingAnswers } from "@/lib/mentor/onboarding.data";

export const metadata: Metadata = { title: "Onboarding — Personal details" };

/** Onboarding step 1 of 7: Personal details (/mentor/onboarding/step-1, Mentor PRD M-09). */
export default async function MentorOnboardingStep1() {
  await requireWizard();
  const [account, answers, photoUrl] = await Promise.all([getOnboardingAccount(), getOnboardingAnswers(), getMentorPhotoUrl()]);
  return <Step1Form account={account} serverDraft={answers.saved.step1 ? answers.step1 : null} savedPhotoUrl={photoUrl} />;
}
