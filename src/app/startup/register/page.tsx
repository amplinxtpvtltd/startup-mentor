import { redirect } from "next/navigation";
import { startupRoutes } from "@/lib/portal/routes";
import { getRegistration } from "@/lib/startup/registration.data";
import { findMissing } from "@/lib/startup/registrationReview";

/** "/startup/register" opens the first step with something missing, or the review when all is filled in. */
export default async function StartupRegisterIndex() {
  const { drafts } = await getRegistration();
  redirect(startupRoutes.registerStep(Math.min(7, ...Object.keys(findMissing(drafts)).map(Number))));
}
