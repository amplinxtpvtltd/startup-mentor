"use client";

/**
 * Last-resort error screen: shown only when the root layout itself failed, so it replaces
 * the whole document and must draw its own <html> and <body> (Next.js rule).
 *
 * Minimal on purpose: no error text is shown (it could leak table names or details), only
 * the short reference `digest`, which matches the server log line for support.
 * Global styles are imported again because this screen does not use the root layout.
 */
import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  // Only `digest` is safe to read: errors from server code arrive without their real message in production.
  const digest =
    typeof error === "object" && error !== null && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  // Browser log for engineers (reference only, no details).
  useEffect(() => {
    console.error("[app] root layout failed", digest ?? "");
  }, [digest]);

  return (
    <html lang="en">
      <body className="bg-surface font-sans text-body-md text-on-surface antialiased min-h-screen">
        {/* No metadata export in this file (Next.js rule), so the tab title is set here. */}
        <title>Something went wrong — AECO Collective Super Admin</title>
        <main className="min-h-screen flex items-center justify-center px-4 py-8">
          <section
            aria-labelledby="global-error-h"
            className="w-full max-w-[440px] bg-surface-card rounded-xl border border-border-subtle shadow-sm p-6 sm:p-8 flex flex-col items-center text-center gap-5"
          >
            <div className="flex flex-col gap-1">
              <h1 id="global-error-h" className="text-headline-sm sm:text-headline-md text-text-heading">
                Something went wrong
              </h1>
              <p className="text-body-md text-on-surface-variant">This page could not be loaded. Please try again in a moment.</p>
              {digest && <p className="text-body-sm text-text-caption mt-1">Reference: {digest}</p>}
            </div>
            {/* Plain button (no shared components): this screen must work even if they fail to load. */}
            <button
              type="button"
              onClick={() => retry()}
              className="h-11 px-6 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md w-full sm:w-auto"
            >
              Try again
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
