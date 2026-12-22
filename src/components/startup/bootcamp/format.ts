import { formatTime } from "@/lib/datetime";
import { sessionEnd } from "@/lib/startup/bootcamp";

/** Initials from a name ("Sanjana Kulkarni" -> "SK"): shown in a round avatar, never a stock photo. */
export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** "3:00 PM – 4:30 PM IST" */
export const timeRange = (session: { at: number; minutes: number }): string =>
  `${formatTime(session.at)} – ${formatTime(sessionEnd(session))} IST`;
