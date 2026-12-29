import type { Metadata } from "next";
import { ApplicationScreen } from "@/components/startup/application/ApplicationScreen";
import { getApplication } from "@/lib/startup/application.data";

export const metadata: Metadata = { title: "Application & Selection - AECO Collective" };

/**
 * Startup "Application & Selection" (PRD S-10). Thin server page: loads the data
 * and hands it to the client screen, which picks the view from the access state.
 * Logged-in pages are already protected by the portal layout.
 */
export default async function ApplicationPage() {
  const data = await getApplication();
  return <ApplicationScreen data={data} />;
}
