"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { MENTOR_SUPPORT_EMAIL } from "@/lib/mentor/config";
import { StateBrandHeader } from "./StateBrandHeader";
import { CraneArt } from "./art";

/**
 * "We're making improvements" (Mentor PRD M-E4): shown while the portal is in maintenance. `backBy` is the end of the
 * maintenance window ("8:30 PM IST"), or `null` when the team has not set a time. "Check again" shows "Checking…"
 * briefly and reloads; PRODUCTION: the server sends the person on once the portal is back.
 */
export function MaintenanceScreen({ backBy }: { backBy: string | null }) {
  const [checking, setChecking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div data-portal="mentor" className="isolate flex-1 flex flex-col sm:bg-surface-container-low">
      <StateBrandHeader plain />
      <main className="flex-1 w-full px-4 sm:px-8 pt-4 pb-10 flex items-start sm:items-center justify-center">
        <section className="relative w-full max-w-md sm:max-w-lg bg-surface-card rounded-xl shadow-sm sm:shadow-lg sm:shadow-primary/5 px-6 py-8 sm:p-10 flex flex-col items-center text-center overflow-hidden">
          <div className="hidden sm:block absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" aria-hidden="true" />
          <div className="w-full max-w-xs mb-6 bg-surface-container-low rounded-xl p-5 flex items-center justify-center" aria-hidden="true">
            <CraneArt />
          </div>
          <h1 className="text-headline-md text-text-heading mb-2">We&apos;re making improvements</h1>
          <p className="text-body-lg text-on-surface-variant mb-8">
            {backBy ? (
              <>
                AECO Collective will be back by <strong className="text-primary-container font-semibold whitespace-nowrap">{backBy}</strong>.
              </>
            ) : (
              "AECO Collective will be back soon."
            )}
          </p>
          <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              disabled={checking}
              onClick={() => {
                setChecking(true);
                timer.current = setTimeout(() => window.location.reload(), 600);
              }}
              className="h-11 px-6 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center justify-center gap-2 shadow-sm hover:bg-primary-hover disabled:opacity-80 disabled:cursor-wait"
            >
              <Icon name="refresh" size={18} className={checking ? "animate-spin" : ""} />
              <span>{checking ? "Checking…" : "Check again"}</span>
            </button>
            {/* Only when a support address is set: an empty mail link would be a dead button */}
            {MENTOR_SUPPORT_EMAIL && (
            <a href={`mailto:${MENTOR_SUPPORT_EMAIL}`} className="h-11 px-5 rounded-lg text-primary-container text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-surface-container-low">
              <Icon name="mail" size={18} />
              <span>Contact support</span>
            </a>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
