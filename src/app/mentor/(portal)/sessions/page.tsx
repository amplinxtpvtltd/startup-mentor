import type { Metadata } from "next";
import { SessionsScreen } from "@/components/mentor/sessions/SessionsScreen";
import { getMentorData } from "@/lib/mentor/api";

export const metadata: Metadata = { title: "Sessions" };

/** Mentor sessions (/mentor/sessions, Mentor PRD M-19 / M-20). `?tab=upcoming|past` picks the tab. */
export default async function MentorSessionsPage({ searchParams }: { searchParams: Promise<{ tab?: string; demo?: string }> }) {
  const { tab, demo } = await searchParams;
  const data = await getMentorData(demo); // `demo` is the prototype's ?demo= switch (PROTOTYPE ONLY – remove before release)
  return <SessionsScreen data={data} initialTab={tab === "past" ? "past" : "upcoming"} />;
}
