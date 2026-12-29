"use client";

/**
 * "Try again" on the You are offline page (prototype `code/superadmin/offline.html`).
 *
 * - Back online: return to the page the person came from, but only if that page is on THIS
 *   site (same origin; never follow a foreign address), otherwise open the Dashboard.
 *   A full page load is used so the browser really fetches the page again.
 * - Still offline: show "Still offline…" under the button. Nothing is lost on this page.
 */
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { adminRoutes, authRoutes } from "@/lib/routes";

/** The previous page on this site, or null (no referrer, another site, or this offline page). */
function previousPageOnThisSite(): string | null {
  try {
    if (!document.referrer) return null;
    const from = new URL(document.referrer);
    if (from.origin !== window.location.origin) return null;
    if (from.pathname === authRoutes.offline) return null; // avoid a loop back to this page
    return from.pathname + from.search;
  } catch {
    // Unreadable referrer: fall back to the Dashboard.
    return null;
  }
}

export function OfflineRetry() {
  const [stillOffline, setStillOffline] = useState(false);

  function handleRetry() {
    if (navigator.onLine) {
      window.location.assign(previousPageOnThisSite() ?? adminRoutes.dashboard);
    } else {
      setStillOffline(true);
    }
  }

  return (
    <div className="w-full flex flex-col items-center gap-3">
      <Button icon="refresh" onClick={handleRetry} className="w-full sm:w-auto">
        Try again
      </Button>
      {/* Polite status line, shown only after a failed try. */}
      <p role="status" className="text-body-sm text-status-error" hidden={!stillOffline}>
        {stillOffline ? "Still offline. Check your internet connection and try again." : ""}
      </p>
    </div>
  );
}
