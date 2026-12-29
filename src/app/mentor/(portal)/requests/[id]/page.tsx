import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RequestDetailScreen } from "@/components/mentor/requests/RequestDetailScreen";
import { getMentorRequest } from "@/lib/mentor/api.data";

export const metadata: Metadata = { title: "Startup request" };

/** One assigned startup (/mentor/requests/[id], Mentor PRD M-18). */
export default async function MentorRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getMentorRequest(id);
  if (!detail) notFound(); // bad or old link: shows not-found.tsx inside the portal frame
  return <RequestDetailScreen detail={detail} />;
}
