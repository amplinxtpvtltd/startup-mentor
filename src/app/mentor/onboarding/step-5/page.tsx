import type { Metadata } from "next";
import { Step5Form } from "@/components/mentor/onboarding/Step5Form";

export const metadata: Metadata = { title: "Onboarding — Download & sign" };

/**
 * Onboarding steps 4 and 5 of 6: download the NDA and MoA, then sign them on paper
 * (/mentor/onboarding/step-5, Mentor PRD M-13). `#sign` jumps to the signing card. `?demo=errors` is PROTOTYPE ONLY – remove before release.
 */
export default async function MentorOnboardingStep5({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <Step5Form demoErrors={demo === "errors"} />;
}
