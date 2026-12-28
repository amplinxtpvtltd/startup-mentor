import type { Metadata } from "next";
import { Step3Form } from "@/components/mentor/onboarding/Step3Form";

export const metadata: Metadata = { title: "Onboarding — Expertise" };

/** Onboarding step 3 of 6: Expertise (/mentor/onboarding/step-3, Mentor PRD M-11). */
export default async function MentorOnboardingStep3() {
  // PRODUCTION: pass the mentor's saved draft from the server (null until the draft loader is connected).
  return <Step3Form serverDraft={null} />;
}
