"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { MENTOR_SUPPORT_EMAIL } from "@/lib/mentor/config";
import { safeInternalPath } from "@/lib/safePath";
import { TangledPathsArt } from "./art";

/**
 * "Something went wrong" (Mentor PRD M-E2, used by both portals): shown when a page could not load. It shows an error reference (also in
 * the server log) that can be copied and quoted to support, "Try again", and "Contact support".
 *
 * `reference` comes from the server (PRODUCTION). `from` is the page that failed: "Try again" opens it again
 * (only a plain path inside the portal is accepted); without it the current page reloads. `onRetry` lets a Next.js
 * error boundary run its own reset.
 */
export function ServerErrorScreen({ reference, from, onRetry }: { reference: string; from?: string | null; onRetry?: () => void }) {
  const [retrying, setRetrying] = useState(false);
  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const target = safeInternalPath(from);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** "Retrying…" briefly, then opens the failed page again (or runs the reset / reloads this one). */
  function retry() {
    setRetrying(true);
    setTimeout(() => {
      if (onRetry) onRetry();
      else if (target) window.location.assign(target);
      else window.location.reload();
    }, 600);
  }

  /** Copies the reference. Without the Clipboard API (plain http) the reference is shown to note down instead. */
  async function copy() {
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(reference);
        ok = true;
      } catch {
        ok = false;
      }
    }
    setCopied(ok ? "ok" : "fail");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied("idle"), 3000);
  }

  return (
    <div className="flex-1 min-w-0 w-full px-4 sm:px-6 lg:px-8 pt-8 flex items-center justify-center">
      {/* Card: soft corner glows (decorative) behind the content */}
      <div className="relative w-full max-w-xl bg-surface-card rounded-xl shadow-sm sm:shadow-md px-6 py-8 sm:p-10 flex flex-col items-center text-center overflow-hidden">
        <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-primary/5 blur-2xl pointer-events-none" aria-hidden="true" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-secondary/5 blur-2xl pointer-events-none" aria-hidden="true" />
        <div className="relative mb-6 flex items-center justify-center w-44 h-32 sm:w-48 sm:h-36 rounded-xl bg-surface-container-low" aria-hidden="true">
          <TangledPathsArt />
        </div>
        <h1 className="relative text-headline-md text-text-heading mb-2">Something went wrong</h1>
        <p className="relative text-body-lg text-on-surface-variant max-w-md mb-4">We couldn&apos;t load this page. Please try again in a moment.</p>
        {/* Error reference: tap to copy, so the person can quote it to support */}
        <button type="button" onClick={copy} className="relative mb-8 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high">
          <span className="text-body-sm">
            Error ref: <span className="font-semibold">{reference}</span>
          </span>
          <Icon name={copied === "ok" ? "check" : "content_copy"} size={16} />
          <span className="sr-only">Copy reference</span>
        </button>
        {/* Actions: stacked full width on phones, side by side on larger screens */}
        <div className="relative w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button type="button" onClick={retry} disabled={retrying} className="h-11 px-6 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center justify-center gap-2 shadow-sm hover:bg-primary-hover disabled:opacity-80 disabled:cursor-wait">
            <Icon name="refresh" size={18} className={retrying ? "animate-spin" : ""} />
            <span>{retrying ? "Retrying…" : "Try again"}</span>
          </button>
          {/* Only when a support address is set: an empty mail link would be a dead button */}
          {MENTOR_SUPPORT_EMAIL && (
          <a href={`mailto:${MENTOR_SUPPORT_EMAIL}?subject=${encodeURIComponent(`Error ${reference}`)}`} className="h-11 px-5 rounded-lg text-primary-container text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-surface-container-low">
            <span>Contact support</span>
            <Icon name="arrow_forward" size={18} />
          </a>
          )}
        </div>
        {/* Live region: "Reference copied" for screen readers and sighted users */}
        <p className="relative mt-4 min-h-[16px] text-body-sm text-secondary" aria-live="polite">
          {copied === "ok" ? "Reference copied." : copied === "fail" ? `Couldn't copy. Note down the reference: ${reference}` : ""}
        </p>
      </div>
    </div>
  );
}
