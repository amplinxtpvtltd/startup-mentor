/**
 * Investor Connect data (Startup PRD S-16).
 *
 * Connection rule (PRD §3.1): investors never contact a startup directly. A startup
 * chooses whether investors may see it and what they see. AmpliNxt reviews every
 * investor intro and arranges the meeting. The startup sees only accepted intros,
 * with the meeting AmpliNxt set up. Contact details are never shared.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getInvestorConnect: `investor_startup_shares` (visibility + shared items, the startup's own row) and
 *    `investor_intros` with status "accepted" for this startup (RLS). Investors are verified by AmpliNxt.
 *  - saveInvestorPrefs: server function: validates the keys, saves, writes an audit row. "Valuation" is
 *    off unless the startup ticks it, and the server enforces what each investor may read.
 *  - The meeting link is sent only for scheduled meetings, and Join opens it only from 15 minutes
 *    before the start until the end.
 */
import { notConnected } from "@/lib/backend";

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
  /** Meeting link. Production sends it only for scheduled meetings. */
  joinUrl: string;
}

export interface InvestorConnectData {
  /** When the server prepared this data (milliseconds, UTC). */
  preparedAt: number;
  prefs: InvestorPrefs;
  meetings: InvestorMeeting[];
}

// Not connected yet: replace with the Supabase call described above.
export async function getInvestorConnect(): Promise<InvestorConnectData> {
  return notConnected("getInvestorConnect");
}

/** Saves the startup's visibility and sharing choices. */
// Not connected yet: replace with the Supabase call described above.
export async function saveInvestorPrefs(prefs: InvestorPrefs): Promise<void> {
  void prefs;
  return notConnected("saveInvestorPrefs");
}

/** The Join button opens from 15 minutes before the start until the end of the meeting. */
export function isMeetingJoinOpen(meeting: Pick<InvestorMeeting, "meetingAt" | "minutes">, now: number): boolean {
  return now >= meeting.meetingAt - 15 * 60_000 && now <= meeting.meetingAt + meeting.minutes * 60_000;
}
