"use client";

import { useEffect } from "react";
import { ServerErrorScreen } from "@/components/states/ServerErrorScreen";

/**
 * Shown inside the Startup portal frame when a page throws an error. Next.js passes `error.digest`, an id
 * that is also written to the server log, so the founder can quote it to support. The error text itself is never shown.
 */
export default function StartupError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // PRODUCTION: send this to the error log (with the digest). Never show the message to the person.
    console.error(error.digest ?? "unknown-error");
  }, [error]);
  return <ServerErrorScreen reference={error.digest ?? "UNKNOWN"} onRetry={reset} />;
}
