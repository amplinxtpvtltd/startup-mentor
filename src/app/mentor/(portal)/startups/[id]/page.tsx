import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StartupProfileScreen } from "@/components/mentor/startups/StartupProfileScreen";
import { getDirectoryStartup } from "@/lib/mentor/api";

export const metadata: Metadata = { title: "Startup profile" };

/**
 * A startup in the directory (/mentor/startups/[id], Mentor PRD M-29), with the "Offer to mentor" button.
 * `?from=interest` makes Back return to the "My interest" tab.
 */
export default async function StartupProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; demo?: string }> }) {
  const [{ id }, { from, demo }] = await Promise.all([params, searchParams]);
  const found = await getDirectoryStartup(id, demo); // `demo` is the prototype's ?demo= switch (PROTOTYPE ONLY – remove before release)
  if (!found) notFound(); // unknown id: shows not-found.tsx inside the portal frame
  return <StartupProfileScreen data={found.data} startup={found.startup} fromInterest={from === "interest"} />;
}
