import type { Metadata } from "next";
import { DashboardScreen } from "@/components/startup/dashboard/DashboardScreen";
import { getPortalSession } from "@/lib/portal/session";
import { getOnboardedDashboard, getReviewDashboard } from "@/lib/startup/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * Startup dashboard (/startup/dashboard, PRD S-09).
 * Loads the data on the server and hands it to the screen, which picks the view
 * for the startup's access state.
 */
export default async function StartupDashboardPage() {
  // Load only the view this startup sees (the layout already loaded the session; it is shared, not read twice).
  const session = await getPortalSession("startup");
  const isIn = session.role === "startup" && (session.access === "SELECTED" || session.access === "ONBOARDED");
  const review = isIn ? null : await getReviewDashboard();
  const onboarded = isIn ? await getOnboardedDashboard() : null;

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom, 0px))" }}>
      <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-6">
        <DashboardScreen review={review} onboarded={onboarded} />
      </div>
    </div>
  );
}
