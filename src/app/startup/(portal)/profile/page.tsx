import type { Metadata } from "next";
import { ProfileScreen } from "@/components/startup/profile/ProfileScreen";
import { getStartupProfile } from "@/lib/startup/profile.data";

export const metadata: Metadata = { title: "Startup profile" };

/** Startup profile (/startup/profile, PRD S-17): the one-page profile mentors and investors see. */
export default async function StartupProfilePage() {
  const data = await getStartupProfile();
  return <ProfileScreen data={data} />;
}
