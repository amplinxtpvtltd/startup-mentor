import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SessionNotesScreen } from "@/components/mentor/notes/SessionNotesScreen";
import { getMentorSession } from "@/lib/mentor/api.data";

export const metadata: Metadata = { title: "Session notes" };

/** Notes and feedback for one past session (/mentor/sessions/[id]/notes, Mentor PRD M-20 / M-23). */
export default async function SessionNotesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getMentorSession(id);
  if (!detail) notFound(); // bad or old link: shows not-found.tsx inside the portal frame
  return <SessionNotesScreen detail={detail} />;
}
