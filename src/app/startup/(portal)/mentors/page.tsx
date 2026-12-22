import type { Metadata } from "next";
import { MentorsScreen } from "@/components/startup/mentors/MentorsScreen";
import { getMentors } from "@/lib/startup/mentors";

export const metadata: Metadata = { title: "Mentors" };

/**
 * Mentors (/startup/mentors, PRD S-13): find a mentor and see connected mentors.
 * PRODUCTION: redirect to the dashboard when the startup is not ONBOARDED.
 */
export default async function MentorsPage() {
  const data = await getMentors();
  return <MentorsScreen data={data} />;
}
