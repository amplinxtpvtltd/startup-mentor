/**
 * Investor Connect data (Startup PRD S-16).
 *
 * Connection rule (PRD §3.1): investors never contact a startup directly. A startup
 * chooses whether investors may see it and what they see. AmpliNxt reviews every
 * investor intro and arranges the meeting. The startup sees only accepted intros,
 * with the meeting AmpliNxt set up. Contact details are never shared.
 *
 * This file is safe for the browser: types, helpers and the actions a button calls.
 * The page data is loaded on the server in `investors.data.ts`.
 */
import { createClient } from "@/lib/supabase/client";

/** The four things a startup can share with investors. */
export type ShareKey = "profile" | "deck" | "traction" | "valuation";

export const SHARE_ITEMS: ReadonlyArray<{ key: ShareKey; label: string; note: string; icon: string }> = [
  { key: "profile", label: "One-page profile", note: "Summary, problem, team and pilots", icon: "description" },
  { key: "deck", label: "Pitch deck", note: "The deck you uploaded at registration", icon: "slideshow" },
  { key: "traction", label: "Traction metrics", note: "Pilots, customers and usage", icon: "trending_up" },
  { key: "valuation", label: "Valuation", note: "The valuation you entered at registration", icon: "lock" },
];

/** What the startup decided: visible or hidden, and which items investors may see. */
export interface InvestorPrefs {
  visible: boolean;
  share: Record<ShareKey, boolean>;
}

/** scheduled = an upcoming meeting · completed = already held. */
export type MeetingStatus = "scheduled" | "completed";

/** A meeting AmpliNxt arranged after accepting an investor's intro request. */
export interface InvestorMeeting {
  id: string;
  name: string;
  role: string;
  firm: string;
  focus: string;
  /** The investor's intro message, as AmpliNxt accepted it. */
  message: string;
  /** When the meeting starts (milliseconds, UTC). */
  meetingAt: number;
  minutes: number;
  status: MeetingStatus;
  /** Meeting link, sent only from 15 minutes before the start until the end; "" otherwise. */
  joinUrl: string;
}

export interface InvestorConnectData {
  /** When the server prepared this data (milliseconds, UTC). */
  preparedAt: number;
  prefs: InvestorPrefs;
  meetings: InvestorMeeting[];
}

/** Saves the startup's visibility and sharing choices. The database checks the keys and writes an audit row. */
export async function saveInvestorPrefs(prefs: InvestorPrefs): Promise<void> {
  const { error } = await createClient().rpc("save_investor_prefs", { p_visible: prefs.visible, p_share: prefs.share });
  if (error) throw error;
}

/** The Join button opens from 15 minutes before the start until the end of the meeting. */
export function isMeetingJoinOpen(meeting: Pick<InvestorMeeting, "meetingAt" | "minutes">, now: number): boolean {
  return now >= meeting.meetingAt - 15 * 60_000 && now <= meeting.meetingAt + meeting.minutes * 60_000;
}
