import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SessionNotesScreen } from "@/components/mentor/notes/SessionNotesScreen";
import { getMentorSession } from "@/lib/mentor/api";

export const metadata: Metadata = { title: "Session notes" };

/** Notes and feedback for one past session (/mentor/sessions/[id]/notes, Mentor PRD M-20 / M-23). */
export default async function SessionNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ demo?: string }> }) {
  const [{ id }, { demo }] = await Promise.all([params, searchParams]);
  const detail = await getMentorSession(id, demo); // `demo` is the prototype's ?demo= switch (PROTOTYPE ONLY – remove before release)
  if (!detail) notFound(); // bad or old link: shows not-found.tsx inside the portal frame
  return <SessionNotesScreen detail={detail} demoFailFirstSave={demo === "savefail"} />;
}
