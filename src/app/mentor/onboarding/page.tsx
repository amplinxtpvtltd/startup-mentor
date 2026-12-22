import { redirect } from "next/navigation";
import { mentorRoutes } from "@/lib/portal/routes";

/** "/mentor/onboarding" opens the first step. PRODUCTION: it opens the first step that is not finished yet. */
export default function MentorOnboardingIndex() {
  redirect(mentorRoutes.onboardingStep(1));
}
