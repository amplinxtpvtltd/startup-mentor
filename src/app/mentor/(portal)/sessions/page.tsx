import type { Metadata } from "next";
import { SessionsScreen } from "@/components/mentor/sessions/SessionsScreen";
import { getMentorData } from "@/lib/mentor/api.data";

export const metadata: Metadata = { title: "Sessions" };

/** Mentor sessions (/mentor/sessions, Mentor PRD M-19 / M-20). `?tab=upcoming|past` picks the tab. */
export default async function MentorSessionsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const data = await getMentorData();
  return <SessionsScreen data={data} initialTab={tab === "past" ? "past" : "upcoming"} />;
}
