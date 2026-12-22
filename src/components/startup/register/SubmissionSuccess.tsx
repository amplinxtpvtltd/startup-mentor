"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { formatDate, formatTime } from "@/lib/datetime";
import { startupRoutes } from "@/lib/portal/routes";
import type { Step1Draft } from "@/lib/startup/registration";
import { readStored, readStoredRaw } from "@/lib/storage";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: the submit time and startup name are read from this browser.
import { DEMO_STEP1, draftKey } from "@/demo/startup/registrationDemo";
import { SUBMITTED_AT_KEY } from "@/demo/startup/demoState";

/** Wrapper that waits for the browser (the demo reads its values from browser storage). */
export function SubmissionSuccess({ accountEmail }: { accountEmail: string }) {
  const mounted = useMounted();
  return mounted ? <SuccessScreen accountEmail={accountEmail} /> : <div className="min-h-screen bg-surface" aria-hidden="true" />;
}

/**
 * Screen S-08: "Application submitted".
 * Shows the startup name, where the receipt went, the reference ID (with a Copy button), when it was
 * submitted, and the three stages that follow (review, selection rounds, final decision).
 * PRODUCTION: the reference ID, e-mail and submit time come from the server's reply to the submit call.
 */
function SuccessScreen({ accountEmail }: { accountEmail: string }) {
  // PROTOTYPE ONLY – remove before release: submit time and name come from browser storage.
  const [submittedMs] = useState(() => {
    const iso = readStoredRaw(SUBMITTED_AT_KEY);
    const ms = iso ? new Date(iso.replace(/^"|"$/g, "")).getTime() : NaN;
    return Number.isNaN(ms) ? Date.now() : ms;
  });
  const [startupName] = useState(() => readStored<Step1Draft | null>(draftKey(1), null)?.startupName.trim().slice(0, 80) || DEMO_STEP1.startupName);
  // PROTOTYPE ONLY – remove before release: the server issues the real reference ID.
  const refId = `AECO-${new Date(submittedMs).getFullYear()}-${String(submittedMs % 100000).padStart(5, "0")}`;

  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");
  const title = useRef<HTMLHeadingElement>(null);
  const refText = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Move focus to the heading so screen readers announce the result.
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    return () => clearTimeout(timer.current);
  }, []);

  /** Copies the reference ID. Without the Clipboard API (plain http) it selects the text so the person can copy it. */
  async function copy() {
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(refId);
        ok = true;
      } catch {
        ok = false;
      }
    } else if (refText.current) {
      const range = document.createRange();
      range.selectNodeContents(refText.current);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    setCopied(ok ? "ok" : "fail");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied("idle"), 2000);
  }

  return (
    <div className="bg-surface font-sans text-body-md text-on-surface antialiased min-h-screen flex flex-col">
      <header className="bg-surface-card border-b border-border-subtle">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-2.5">
          <BrandMark size={32} />
          <div className="min-w-0 leading-tight">
            <p className="text-title text-text-heading truncate">AECO Collective</p>
            <p className="text-body-sm text-text-caption truncate">AmpliNxt ConTech Foundry</p>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 py-6 sm:py-10 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[min(640px,100%)] h-72 bg-linear-to-b from-secondary-container/30 to-transparent blur-3xl pointer-events-none rounded-full" aria-hidden="true" />

        <section className="relative w-full max-w-2xl mx-auto sm:bg-surface-card sm:rounded-xl sm:shadow-xl sm:shadow-primary/5 sm:border sm:border-border-subtle sm:p-8">
          {/* Confirmation */}
          <div className="flex flex-col items-center text-center">
            <div className="pop relative flex items-center justify-center w-20 h-20 mb-4">
              <div className="absolute inset-0 rounded-full bg-status-success/15" />
              <div className="relative w-16 h-16 rounded-full bg-status-success flex items-center justify-center text-on-primary shadow-md shadow-status-success/30">
                <span aria-hidden="true" className="material-symbols-outlined icon-fill" style={{ fontSize: 36, fontVariationSettings: "'FILL' 1, 'wght' 700" }}>
                  check
                </span>
              </div>
            </div>
            <h1 ref={title} tabIndex={-1} className="text-headline-md sm:text-headline-lg text-text-heading focus:outline-hidden">
              Application submitted
            </h1>
            <p className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high text-label-sm uppercase tracking-wider text-text-heading">
              <span>{startupName}</span>
            </p>
            <p className="text-body-md text-text-caption mt-3 max-w-md">
              A receipt has been sent to your email (<span className="font-semibold text-on-surface break-all">{accountEmail}</span>).
            </p>

            {/* Reference ID */}
            <div className="mt-5 w-full sm:w-auto flex items-center justify-between gap-3 pl-4 pr-1.5 py-1.5 rounded-xl bg-surface-container-low">
              <div className="flex items-center gap-2 min-w-0">
                <Icon name="receipt_long" size={18} className="text-primary-container" />
                <span className="text-body-sm text-text-caption">Reference ID</span>
                <span ref={refText} className="text-label-md text-primary tracking-wide select-all">
                  {refId}
                </span>
              </div>
              <button type="button" onClick={copy} className="h-9 px-3 rounded-lg bg-surface-card text-secondary hover:text-primary text-label-md flex items-center gap-1 shadow-sm transition-colors">
                <Icon name={copied === "ok" ? "check" : "content_copy"} size={16} />
                <span>{copied === "ok" ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <p className="sr-only" aria-live="polite">
              {copied === "ok" ? "Reference ID copied" : copied === "fail" ? "Select the reference ID to copy it" : ""}
            </p>
            <p className="mt-2 text-body-sm text-text-caption">
              Submitted <span>{`${formatDate(submittedMs)}, ${formatTime(submittedMs)}`}</span>
            </p>
          </div>

          {/* What happens next: the next stages of the status tracker (PRD S-09) */}
          <div className="mt-8 bg-surface-card sm:bg-surface-container-low/60 rounded-xl border border-border-subtle sm:border-0 p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Icon name="route" size={22} className="text-secondary" />
              <h2 className="text-title text-text-heading">What happens next</h2>
            </div>
            <ol className="relative">
              <li className="relative flex gap-3.5 pb-5">
                <span className="absolute left-4 top-9 bottom-0 w-0.5 bg-secondary-container" aria-hidden="true" />
                <span className="relative z-10 w-8 h-8 rounded-full bg-primary-container text-on-primary flex items-center justify-center text-label-md shrink-0">1</span>
                <div className="min-w-0 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-label-md text-text-heading">AmpliNxt reviews your application</h3>
                    <span className="px-2 py-0.5 rounded-full bg-status-warning/15 text-status-warning text-label-sm uppercase">Under review</span>
                  </div>
                  <p className="text-body-sm text-text-caption mt-1">The team checks your profile and documents. You&apos;ll get an email and a notification if anything is needed.</p>
                </div>
              </li>
              <li className="relative flex gap-3.5 pb-5">
                <span className="absolute left-4 top-9 bottom-0 w-0.5 bg-border-subtle" aria-hidden="true" />
                <span className="relative z-10 w-8 h-8 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center text-label-md shrink-0">2</span>
                <div className="min-w-0 pt-1">
                  <h3 className="text-label-md text-text-heading">Selection rounds</h3>
                  <p className="text-body-sm text-text-caption mt-1">Shortlisted startups are invited to the selection rounds. Dates appear on your dashboard.</p>
                </div>
              </li>
              <li className="relative flex gap-3.5">
                <span className="relative z-10 w-8 h-8 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center text-label-md shrink-0">3</span>
                <div className="min-w-0 pt-1">
                  <h3 className="text-label-md text-text-heading">Final decision</h3>
                  <p className="text-body-sm text-text-caption mt-1">You&apos;ll be told the outcome by email and on your dashboard. Selected startups move to onboarding.</p>
                </div>
              </li>
            </ol>
          </div>

          <Link
            href={startupRoutes.dashboard}
            className="mt-6 w-full sm:w-auto sm:mx-auto h-12 sm:h-11 px-6 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-sm transition-colors active:scale-[0.99] sm:max-w-xs"
          >
            <span>Go to dashboard</span>
            <Icon name="arrow_forward" size={18} />
          </Link>
        </section>
      </main>
    </div>
  );
}
