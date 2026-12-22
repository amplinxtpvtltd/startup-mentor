import type { Metadata } from "next";
import { MaintenanceScreen } from "@/components/states/MaintenanceScreen";
import { getBackByText } from "@/lib/maintenance";

export const metadata: Metadata = { title: "Maintenance" };

/** "We're making improvements" (/maintenance, Mentor PRD M-E4). */
export const dynamic = "force-dynamic";

export default function MaintenancePage() {
  return <MaintenanceScreen backBy={getBackByText()} />;
}
