"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import { useStartupSession } from "@/lib/portal/session-context";
import type { InvestorConnectData, InvestorPrefs } from "@/lib/startup/investors";
import { useStoredValue } from "@/lib/useStoredValue";
// PROTOTYPE ONLY – remove before release: the demo remembers the saved choices in this browser.
import { PREFS_KEY } from "@/demo/startup/investorsDemo";
import { MeetingsCard } from "./MeetingsCard";
import { VisibilityCard } from "./VisibilityCard";

/** How often the clock is refreshed so a Join button opens on time without a reload. */
const CLOCK_TICK_MS = 30_000;

/**
 * Investor Connect (Startup PRD S-16): opens when the startup is ONBOARDED, otherwise a
 * closed message points back to the dashboard.
 *
 * Two cards: "Investor visibility" (what investors may see) and "Investor meetings"
 * (read-only, arranged by AmpliNxt).
 */
export function InvestorConnectScreen({ data }: { data: InvestorConnectData }) {
  const { access } = useStartupSession();

  // Saved choices: the server's, or (demo) what this browser saved. PROTOTYPE ONLY – remove before release.
  const savedInBrowser = useStoredValue<InvestorPrefs | null>(PREFS_KEY, null);
  const saved = savedInBrowser ?? data.prefs;

  const [now, setNow] = useState(data.preparedAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom, 0px))" }}>
      <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-6">
        <section>
          <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Investor Connect</h1>
          <p className="text-body-md text-text-caption mt-1">
            Choose if investors can see your startup and what they see. AmpliNxt reviews every investor intro and arranges the meeting.
          </p>
        </section>

        {access !== "ONBOARDED" ? (
          <section className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-6 sm:p-10 text-center flex flex-col items-center">
            <span className="w-12 h-12 rounded-full bg-surface-card text-outline flex items-center justify-center mb-3">
              <Icon name="lock" size={24} />
            </span>
            <h2 className="text-title text-text-heading">Investor Connect opens after onboarding</h2>
            <Link href={startupRoutes.dashboard} className="mt-4 h-11 px-5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-2">
              Back to dashboard
            </Link>
          </section>
        ) : (
          <div className="flex flex-col gap-5 sm:gap-6">
            {/* `key` restarts the card's draft when the saved choices change. */}
            <VisibilityCard key={JSON.stringify(saved)} saved={saved} />
            <MeetingsCard meetings={data.meetings} now={now} />
          </div>
        )}
      </div>
    </div>
  );
}
