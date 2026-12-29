import type { Metadata } from "next";
import { BootCampScreen } from "@/components/startup/bootcamp/BootCampScreen";
import { requireStartupAccess } from "@/lib/portal/session";
import { getBootCamp } from "@/lib/startup/bootcamp.data";

export const metadata: Metadata = { title: "Boot Camp" };

/**
 * Boot Camp (/startup/boot-camp, PRD S-12): upcoming sessions, calendar and "My attendance".
 * Only for ONBOARDED startups; others go to their dashboard.
 */
export default async function BootCampPage() {
  await requireStartupAccess(["ONBOARDED"]);
  const data = await getBootCamp();
  return <BootCampScreen data={data} />;
}
