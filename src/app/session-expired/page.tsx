import type { Metadata } from "next";
import { SessionExpiredScreen } from "@/components/states/SessionExpiredScreen";

export const metadata: Metadata = { title: "Session expired" };

/** "Your session has expired" (/session-expired?from=/mentor/sessions, Mentor PRD M-E5). */
export default async function SessionExpiredPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return <SessionExpiredScreen from={from} />;
}
