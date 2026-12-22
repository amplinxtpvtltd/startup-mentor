import type { Metadata } from "next";
import { MentorProfileScreen } from "@/components/mentor/profile/MentorProfileScreen";
import { getMentorProfile } from "@/lib/mentor/profile";

export const metadata: Metadata = { title: "Profile" };

/**
 * Mentor profile (/mentor/profile, Mentor PRD M-26). `?tab=view|edit|security` picks the tab, so links and Back keep it.
 * `?demo=` is the prototype's switch (errors, google, wrong-password): PROTOTYPE ONLY – remove before release.
 */
export default async function MentorProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string; demo?: string }> }) {
  const { tab, demo } = await searchParams;
  const data = await getMentorProfile();
  return <MentorProfileScreen data={data} initialTab={tab === "edit" || tab === "security" ? tab : "view"} demo={demo} />;
}
