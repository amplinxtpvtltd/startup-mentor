import type { Metadata } from "next";
import { FindStartupsScreen, type FindStartupsParams } from "@/components/mentor/startups/FindStartupsScreen";
import { getMentorData } from "@/lib/mentor/api.data";
import { requireMentorAccess } from "@/lib/mentor/guard";

export const metadata: Metadata = { title: "Find startups" };

/**
 * Find startups (/mentor/startups, Mentor PRD M-28).
 * Search, filters, sort and tab are kept in the address (?q=, ?stage=, ?sort=, ?tab=interest), so links and Back keep them.
 */
export default async function FindStartupsPage({ searchParams }: { searchParams: Promise<FindStartupsParams> }) {
  await requireMentorAccess("active"); // locked after the association has ended
  const params = await searchParams;
  const data = await getMentorData();
  return <FindStartupsScreen data={data} params={params} />;
}
