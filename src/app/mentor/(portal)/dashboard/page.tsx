import type { Metadata } from "next";
import { MentorDashboardScreen } from "@/components/mentor/dashboard/MentorDashboardScreen";
import { getMentorData } from "@/lib/mentor/api.data";
import { requireMentorAccess } from "@/lib/mentor/guard";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * Mentor dashboard (/mentor/dashboard, Mentor PRD M-16).
 * Loads the mentor's data on the server and hands it to the screen.
 */
export default async function MentorDashboardPage() {
  await requireMentorAccess("active"); // an ended mentor goes to "Association ended"
  const data = await getMentorData();
  return <MentorDashboardScreen data={data} />;
}
