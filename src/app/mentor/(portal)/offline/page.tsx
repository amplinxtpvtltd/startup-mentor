import type { Metadata } from "next";
import { OfflineScreen } from "@/components/states/OfflineScreen";

export const metadata: Metadata = { title: "Offline" };

/** "No internet connection" (/mentor/offline?from=/mentor/sessions, Mentor PRD M-E3). */
export default async function OfflinePage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return <OfflineScreen from={from} />;
}
