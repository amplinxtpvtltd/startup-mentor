import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MentorProfileScreen } from "@/components/startup/mentors/MentorProfileScreen";
import { requireStartupAccess } from "@/lib/portal/session";
import { getMentorProfile } from "@/lib/startup/mentors";

type Params = { id: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const data = await getMentorProfile((await params).id);
  return { title: data ? `${data.mentor.name} — Mentors` : "Mentor not found" };
}

/**
 * Mentor profile (/startup/mentors/[id], PRD S-14). An unknown id shows the "Mentor not found" page.
 * Only for ONBOARDED startups; others go to their dashboard.
 */
export default async function MentorProfilePage({ params }: { params: Promise<Params> }) {
  await requireStartupAccess(["ONBOARDED"]);
  const data = await getMentorProfile((await params).id);
  if (!data) notFound();
  return <MentorProfileScreen data={data} />;
}
