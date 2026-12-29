import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MentoringSessionsScreen } from "@/components/startup/mentoring/MentoringSessionsScreen";
import { startupRoutes } from "@/lib/portal/routes";
import { requireStartupAccess } from "@/lib/portal/session";
import { getMentoringSessions } from "@/lib/startup/mentoring.data";

export const metadata: Metadata = { title: "Mentoring sessions" };

/**
 * Mentoring sessions (/startup/sessions, PRD S-15).
 * `?request=<mentor id>` opens the "Request a mentoring session" pop-up for that mentor. An id that
 * is not a known mentor sends the person to Find a mentor to pick one.
 * Only for ONBOARDED startups; others go to their dashboard.
 */
export default async function MentoringSessionsPage({ searchParams }: { searchParams: Promise<{ request?: string }> }) {
  const { request } = await searchParams;
  await requireStartupAccess(["ONBOARDED"]);
  const data = await getMentoringSessions();
  if (request && !data.mentors.some((m) => m.id === request)) redirect(startupRoutes.mentors);
  return <MentoringSessionsScreen data={data} requestMentorId={request ?? null} />;
}
