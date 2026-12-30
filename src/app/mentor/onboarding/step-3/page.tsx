import type { Metadata } from "next";
import { Step3Form } from "@/components/mentor/onboarding/Step3Form";
import { requireWizard } from "@/lib/mentor/guard";
import { getOnboardingAnswers } from "@/lib/mentor/onboarding.data";

export const metadata: Metadata = { title: "Onboarding — Expertise" };

/** Onboarding step 3 of 7: Expertise (/mentor/onboarding/step-3, Mentor PRD M-11). */
export default async function MentorOnboardingStep3() {
  await requireWizard();
  const answers = await getOnboardingAnswers();
  return <Step3Form serverDraft={answers.saved.step3 ? answers.step3 : null} />;
}
