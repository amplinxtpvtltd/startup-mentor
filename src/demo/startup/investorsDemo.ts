/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake investor meetings and sharing choices, ported from code/startup/investor-connect.html.
 * Names and firms are fictional (marked "demo"). The scheduled meeting matches the
 * dashboard's "Investor meeting arranged" notification.
 *
 * The demo keeps the startup's choices in browser storage ("aeco.investor.prefs").
 * PRD: visibility is OFF by default. The demo starts ON because it already has intro requests.
 */
import { istAt } from "@/lib/datetime";
import type { InvestorConnectData, InvestorPrefs } from "@/lib/startup/investors";
import { writeStored } from "@/lib/storage";

export const PREFS_KEY = "investor.prefs";

/** Starting choices of the demo. */
export const DEMO_PREFS: InvestorPrefs = {
  visible: true,
  share: { profile: true, deck: true, traction: true, valuation: false },
};

export function buildDemoInvestorConnect(now: number): InvestorConnectData {
  return {
    preparedAt: now,
    prefs: DEMO_PREFS,
    meetings: [
      {
        id: "i1", name: "Arjun Mehta", role: "Partner", firm: "Example Capital (demo)", focus: "Early-stage ConTech",
        message: "We liked your pilot results on commercial sites. Could we set up a 20-minute call about your next round?",
        meetingAt: istAt(3, 11, 0, now), minutes: 30, status: "scheduled", joinUrl: "https://meet.example.com/aeco-investor-i1",
      },
      {
        id: "i2", name: "Leena Shah", role: "Principal", firm: "Sample Ventures (demo)", focus: "Construction and infrastructure",
        message: "We are reviewing your deck and traction. Happy to connect for an intro chat.",
        meetingAt: istAt(-9, 16, 0, now), minutes: 30, status: "completed", joinUrl: "https://meet.example.com/aeco-investor-i2",
      },
    ],
  };
}

export function demoSavePrefs(prefs: InvestorPrefs): void {
  writeStored(PREFS_KEY, prefs);
}
