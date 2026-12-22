"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { safeInternalPath } from "@/lib/safePath";
import { mentorRoutes } from "@/lib/portal/routes";
import { WifiOffArt } from "./art";

/**
 * "No internet connection" (Mentor PRD M-E3). An amber bar under the header, a card, and Retry: it checks briefly and
 * goes back to the page the mentor was on if the connection is there, otherwise says so. If the connection returns by
 * itself the page returns too. `from` is the page the mentor was on (only a plain path inside the portal is accepted).
 * `demoOffline` is the prototype's ?demo=offline (PROTOTYPE ONLY – remove before release): it stays "offline" so Retry can be tried while online.
 */
export function OfflineScreen({ from, demoOffline }: { from?: string | null; demoOffline: boolean }) {
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const back = safeInternalPath(from) ?? mentorRoutes.dashboard;
  const online = () => !demoOffline && navigator.onLine;

  // Back online without pressing Retry: return by itself.
  useEffect(() => {
    const onOnline = () => {
      if (!demoOffline && navigator.onLine) window.location.assign(back);
    };
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("online", onOnline);
      clearTimeout(timer.current);
    };
  }, [back, demoOffline]);

  function retry() {
    setChecking(true);
    setStatus("");
    timer.current = setTimeout(() => {
      if (online()) {
        window.location.assign(back);
        return;
      }
      setChecking(false);
      setStatus("Still offline. Check your Wi-Fi or mobile data.");
    }, 800);
  }

  return (
    <div className="flex-1 min-w-0 w-full flex flex-col">
      {/* Amber bar under the header: tells the mentor at a glance that the connection is gone */}
      <div className="w-full bg-warning-container text-status-warning">
        <div className="px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-center gap-2">
          <Icon name="cloud_off" size={20} filled />
          <p className="text-label-md">You&apos;re offline.</p>
        </div>
      </div>
      <div className="flex-1 px-4 sm:px-6 lg:px-8 pt-8 flex items-center justify-center">
        <div className="relative w-full max-w-lg bg-surface-card rounded-xl shadow-sm sm:shadow-md px-6 py-8 sm:p-10 flex flex-col items-center text-center overflow-hidden">
          <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-primary/5 pointer-events-none" aria-hidden="true" />
          <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-secondary/5 pointer-events-none" aria-hidden="true" />
          {/* Illustration: shrinks slightly while checking */}
          <div className={`relative w-36 h-36 mb-6 flex items-center justify-center transition-transform duration-300 ${checking ? "scale-95" : ""}`} aria-hidden="true">
            <WifiOffArt />
          </div>
          <h1 className="relative text-headline-md text-text-heading mb-2">No internet connection</h1>
          <p className="relative text-body-lg text-on-surface-variant max-w-sm mb-8">Check your connection and try again.</p>
          <button type="button" onClick={retry} disabled={checking} className="relative w-full sm:w-auto h-11 px-6 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center justify-center gap-2 shadow-sm hover:bg-primary-hover disabled:opacity-80 disabled:cursor-wait">
            <Icon name="refresh" size={18} className={checking ? "animate-spin" : ""} />
            <span>{checking ? "Checking…" : "Retry"}</span>
          </button>
          {/* Result of Retry ("Still offline…"): a polite live region so screen readers hear it */}
          <p className="relative mt-4 min-h-[16px] text-body-sm text-on-surface-variant" aria-live="polite">
            {status}
          </p>
        </div>
      </div>
    </div>
  );
}
