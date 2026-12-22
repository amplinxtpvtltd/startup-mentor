import { redirect } from "next/navigation";
import { startupRoutes } from "@/lib/portal/routes";

/** "/startup/register" opens the first step. PRODUCTION: it opens the first step that is not finished yet. */
export default function StartupRegisterIndex() {
  redirect(startupRoutes.registerStep(1));
}
