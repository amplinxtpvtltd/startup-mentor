import type { Metadata } from "next";
import { FindStartupsScreen, type FindStartupsParams } from "@/components/mentor/startups/FindStartupsScreen";
import { getMentorData } from "@/lib/mentor/api";

export const metadata: Metadata = { title: "Find startups" };

/**
 * Find startups (/mentor/startups, Mentor PRD M-28).
 * Search, filters, sort and tab are kept in the address (?q=, ?stage=, ?sort=, ?tab=interest), so links and Back keep them.
 */
export default async function FindStartupsPage({ searchParams }: { searchParams: Promise<FindStartupsParams & { demo?: string }> }) {
  const { demo, ...params } = await searchParams;
  const data = await getMentorData(demo); // `demo` is the prototype's ?demo= switch (PROTOTYPE ONLY – remove before release)
  return <FindStartupsScreen data={data} params={params} />;
}
