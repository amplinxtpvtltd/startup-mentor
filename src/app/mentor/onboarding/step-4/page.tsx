import type { Metadata } from "next";
import { Step4Form } from "@/components/mentor/onboarding/Step4Form";
import { requireWizard } from "@/lib/mentor/guard";
import { getOnboardingAnswers } from "@/lib/mentor/onboarding.data";

export const metadata: Metadata = { title: "Onboarding — Engagement model" };

/** Onboarding step 4 of 7: Engagement model and available days (/mentor/onboarding/step-4, Mentor PRD M-12). */
export default async function MentorOnboardingStep4() {
  await requireWizard();
  const answers = await getOnboardingAnswers();
  return <Step4Form serverDraft={answers.saved.step4 ? answers.step4 : null} />;
}
