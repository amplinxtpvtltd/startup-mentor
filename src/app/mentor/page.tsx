import { redirect } from "next/navigation";
import { mentorRoutes } from "@/lib/portal/routes";

/** "/mentor" has no page of its own: it opens the dashboard. PRODUCTION: the middleware sends a mentor who is not active yet to onboarding or the approval status. */
export default function MentorIndex() {
  redirect(mentorRoutes.dashboard);
}
