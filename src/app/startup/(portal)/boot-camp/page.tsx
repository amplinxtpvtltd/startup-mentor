import type { Metadata } from "next";
import { BootCampScreen } from "@/components/startup/bootcamp/BootCampScreen";
import { getBootCamp } from "@/lib/startup/bootcamp";

export const metadata: Metadata = { title: "Boot Camp" };

/**
 * Boot Camp (/startup/boot-camp, PRD S-12): upcoming sessions, calendar and "My attendance".
 * PRODUCTION: redirect to the dashboard when the startup is not ONBOARDED.
 */
export default async function BootCampPage() {
  const data = await getBootCamp();
  return <BootCampScreen data={data} />;
}
