import type { Metadata } from "next";
import { Step5Form } from "@/components/mentor/onboarding/Step5Form";
import { requireWizard } from "@/lib/mentor/guard";
import { getAgreementTemplates, getOnboardingAnswers } from "@/lib/mentor/onboarding.data";

export const metadata: Metadata = { title: "Onboarding — Download & sign" };

/**
 * Onboarding steps 4 and 5 of 6: download the NDA and MoA, then sign them on paper
 * (/mentor/onboarding/step-5, Mentor PRD M-13). `#sign` jumps to the signing card.
 */
export default async function MentorOnboardingStep5() {
  await requireWizard();
  const [answers, templates] = await Promise.all([getOnboardingAnswers(), getAgreementTemplates()]);
  return <Step5Form serverDraft={answers.step5} templates={templates} />;
}
