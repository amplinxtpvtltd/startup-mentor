import type { Metadata } from "next";
import { MentorProfileScreen } from "@/components/mentor/profile/MentorProfileScreen";
import { getMentorProfile } from "@/lib/mentor/profile.data";

export const metadata: Metadata = { title: "Profile" };

/**
 * Mentor profile (/mentor/profile, Mentor PRD M-26). `?tab=view|edit|security` picks the tab, so links and Back keep it.
 */
export default async function MentorProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const data = await getMentorProfile();
  return <MentorProfileScreen data={data} initialTab={tab === "edit" || tab === "security" ? tab : "view"} />;
}
