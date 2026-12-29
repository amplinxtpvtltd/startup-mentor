"use client";

/**
 * Shown inside the panel frame when a page failed to load its data (server error,
 * or a data function not connected to the backend yet). The menu stays usable.
 * The error text itself is never shown: it could leak table names or details.
 */
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function PanelError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Browser log for engineers; `digest` matches the server log line.
  useEffect(() => {
    console.error("[panel] page failed", error.digest ?? "");
  }, [error]);

  return (
    <div className="max-w-xl mx-auto text-center py-16">
      <span className="w-16 h-16 rounded-full bg-error-container text-status-error flex items-center justify-center mx-auto mb-4">
        <Icon name="cloud_off" size={32} />
      </span>
      <h1 className="text-headline-md text-text-heading">Something went wrong</h1>
      <p className="text-body-md text-text-caption mt-2">This page could not be loaded. Please try again in a moment.</p>
      {error.digest && <p className="text-body-sm text-text-caption mt-2">Reference: {error.digest}</p>}
      <div className="mt-6 flex justify-center">
        <Button icon="refresh" onClick={reset}>
          Try again
        </Button>
      </div>
    </div>
  );
}
