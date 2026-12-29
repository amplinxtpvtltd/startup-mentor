/** Loads the Investor Connect page (Startup PRD S-16) on the server. RLS and the view limit it to this startup. */
import { createClient } from "@/lib/supabase/server";
import { toMs } from "@/lib/supabase/values";
import type { InvestorConnectData } from "./investors";

export async function getInvestorConnect(): Promise<InvestorConnectData> {
  const supabase = await createClient();
  const [prefs, meetings] = await Promise.all([
    supabase.from("investor_prefs").select("visible, share_profile, share_deck, share_traction, share_valuation").maybeSingle(),
    supabase
      .from("my_investor_meetings")
      .select("id, name, role, firm, focus, message, meeting_at, duration_minutes, status, meeting_link")
      .order("meeting_at"),
  ]);
  if (prefs.error) throw prefs.error;
  if (meetings.error) throw meetings.error;

  return {
    preparedAt: Date.now(),
    prefs: {
      // Nothing saved yet: hidden from investors, and valuation off (same defaults as the table).
      visible: prefs.data?.visible ?? false,
      share: {
        profile: prefs.data?.share_profile ?? true,
        deck: prefs.data?.share_deck ?? true,
        traction: prefs.data?.share_traction ?? true,
        valuation: prefs.data?.share_valuation ?? false,
      },
    },
    meetings: (meetings.data ?? []).map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role ?? "",
      firm: m.firm ?? "",
      focus: m.focus ?? "",
      message: m.message ?? "",
      meetingAt: toMs(m.meeting_at),
      minutes: m.duration_minutes,
      status: m.status === "completed" ? "completed" : "scheduled",
      joinUrl: m.meeting_link ?? "",
    })),
  };
}
