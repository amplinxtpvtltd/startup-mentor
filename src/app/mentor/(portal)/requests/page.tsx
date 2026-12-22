import type { Metadata } from "next";
import { RequestsScreen } from "@/components/mentor/requests/RequestsScreen";
import { getMentorData } from "@/lib/mentor/api";
import { pickInitialTab } from "@/lib/mentor/requests";

export const metadata: Metadata = { title: "Startup requests" };

/**
 * Startup requests (/mentor/requests, Mentor PRD M-17).
 * `?tab=new|active|ended` picks the tab, so links and the Back button keep it.
 */
export default async function MentorRequestsPage({ searchParams }: { searchParams: Promise<{ tab?: string; demo?: string }> }) {
  const { tab, demo } = await searchParams;
  const data = await getMentorData(demo); // `demo` is the prototype's ?demo= switch (PROTOTYPE ONLY – remove before release)
  return <RequestsScreen data={data} initialTab={pickInitialTab(tab, data.assignments)} />;
}
