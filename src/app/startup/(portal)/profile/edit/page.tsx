import type { Metadata } from "next";
import { ProfileEditScreen } from "@/components/startup/profile/ProfileEditScreen";
import { getStartupProfile } from "@/lib/startup/profile.data";

export const metadata: Metadata = { title: "Edit startup profile" };

/** Edit startup profile (/startup/profile/edit, PRD S-17). Minor edits publish; key edits go to AmpliNxt for approval. */
export default async function StartupProfileEditPage() {
  const data = await getStartupProfile();
  return <ProfileEditScreen data={data} />;
}
