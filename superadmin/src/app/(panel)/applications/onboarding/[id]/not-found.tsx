import { NotFoundCard } from "@/components/applications/NotFoundCard";
import { adminRoutes } from "@/lib/routes";

/** Shown when `/applications/onboarding/<id>` matches no onboarding record (prototype "not found" state). */
export default function OnboardingNotFound() {
  return <NotFoundCard text="This onboarding record was not found." backHref={adminRoutes.applications("onboarding")} backLabel="Back to onboarding" />;
}
