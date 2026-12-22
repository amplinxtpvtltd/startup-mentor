import type { Metadata } from "next";
import { Step3Form } from "@/components/mentor/onboarding/Step3Form";

export const metadata: Metadata = { title: "Onboarding — Expertise" };

/** Onboarding step 3 of 6: Expertise (/mentor/onboarding/step-3, Mentor PRD M-11). `?demo=errors` is PROTOTYPE ONLY – remove before release. */
export default async function MentorOnboardingStep3({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  // PRODUCTION: pass the mentor's saved draft from the server; the demo reads it in the browser.
  return <Step3Form serverDraft={null} demoErrors={demo === "errors"} />;
}
