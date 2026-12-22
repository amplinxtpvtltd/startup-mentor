import type { Metadata } from "next";
import { MentorDashboardScreen } from "@/components/mentor/dashboard/MentorDashboardScreen";
import { getMentorData } from "@/lib/mentor/api";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * Mentor dashboard (/mentor/dashboard, Mentor PRD M-16).
 * Loads the mentor's data on the server and hands it to the screen.
 */
export default async function MentorDashboardPage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams; // PROTOTYPE ONLY – remove before release: the ?demo= switch
  const data = await getMentorData(demo);
  return <MentorDashboardScreen data={data} />;
}
