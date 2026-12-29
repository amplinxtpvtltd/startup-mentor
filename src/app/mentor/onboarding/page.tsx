import { redirect } from "next/navigation";
import { requireWizard } from "@/lib/mentor/guard";
import { getFirstOpenStep } from "@/lib/mentor/onboarding.data";
import { mentorRoutes } from "@/lib/portal/routes";

/** "/mentor/onboarding" opens the first step that is not finished yet. */
export default async function MentorOnboardingIndex() {
  await requireWizard();
  redirect(mentorRoutes.onboardingStep(await getFirstOpenStep()));
}
