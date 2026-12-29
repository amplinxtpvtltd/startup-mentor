import type { Metadata } from "next";
import { MentorsScreen } from "@/components/startup/mentors/MentorsScreen";
import { requireStartupAccess } from "@/lib/portal/session";
import { getMentors } from "@/lib/startup/mentors";

export const metadata: Metadata = { title: "Mentors" };

/**
 * Mentors (/startup/mentors, PRD S-13): find a mentor and see connected mentors.
 * Only for ONBOARDED startups; others go to their dashboard.
 */
export default async function MentorsPage() {
  await requireStartupAccess(["ONBOARDED"]);
  const data = await getMentors();
  return <MentorsScreen data={data} />;
}
