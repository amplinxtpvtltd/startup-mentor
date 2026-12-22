import type { Metadata } from "next";
import { MentorNotificationsScreen } from "@/components/mentor/notifications/MentorNotificationsScreen";
import { getMentorData } from "@/lib/mentor/api";

export const metadata: Metadata = { title: "Notifications" };

/**
 * Notifications (/mentor/notifications, Mentor PRD M-27). The list comes from the portal session (the same one the
 * bell shows), so reading one here updates the bell too. `?filter=` keeps the chosen filter.
 */
export default async function MentorNotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string; demo?: string }> }) {
  const { filter, demo } = await searchParams;
  const { now } = await getMentorData(demo); // the server time, so "12 min ago" agrees between server and browser (`demo` is PROTOTYPE ONLY – remove before release)
  return <MentorNotificationsScreen now={now} initialFilter={filter ?? "all"} />;
}
