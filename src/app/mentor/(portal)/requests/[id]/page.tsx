import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RequestDetailScreen } from "@/components/mentor/requests/RequestDetailScreen";
import { getMentorRequest } from "@/lib/mentor/api";

export const metadata: Metadata = { title: "Startup request" };

/** One assigned startup (/mentor/requests/[id], Mentor PRD M-18). */
export default async function MentorRequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ demo?: string }> }) {
  const [{ id }, { demo }] = await Promise.all([params, searchParams]);
  const detail = await getMentorRequest(id, demo); // `demo` is the prototype's ?demo= switch (PROTOTYPE ONLY – remove before release)
  if (!detail) notFound(); // bad or old link: shows not-found.tsx inside the portal frame
  return <RequestDetailScreen detail={detail} />;
}
