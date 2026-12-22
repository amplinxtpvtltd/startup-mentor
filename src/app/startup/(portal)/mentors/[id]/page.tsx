import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MentorProfileScreen } from "@/components/startup/mentors/MentorProfileScreen";
import { getMentorProfile } from "@/lib/startup/mentors";

type Params = { id: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const data = await getMentorProfile((await params).id);
  return { title: data ? `${data.mentor.name} — Mentors` : "Mentor not found" };
}

/**
 * Mentor profile (/startup/mentors/[id], PRD S-14). An unknown id shows the "Mentor not found" page.
 * PRODUCTION: redirect to the dashboard when the startup is not ONBOARDED.
 */
export default async function MentorProfilePage({ params }: { params: Promise<Params> }) {
  const data = await getMentorProfile((await params).id);
  if (!data) notFound();
  return <MentorProfileScreen data={data} />;
}
