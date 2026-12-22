import { redirect } from "next/navigation";
import { startupRoutes } from "@/lib/portal/routes";

/** "/startup" has no page of its own: it opens the dashboard. PRODUCTION: the middleware sends a startup that has not applied yet to the registration. */
export default function StartupIndex() {
  redirect(startupRoutes.dashboard);
}
