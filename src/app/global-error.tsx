"use client";

/**
 * The last safety net: shown when even the page frame fails (an error in the root layout). It must bring its own
 * <html> and <body>, so it uses plain styles only and no other component.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f8f9ff", color: "#0d1c2f", margin: 0, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
        <div style={{ maxWidth: 480, textAlign: "center" }}>
          <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ color: "#434751", margin: "0 0 16px" }}>We couldn&apos;t load this page. Please try again in a moment.</p>
          <p style={{ fontSize: 12, color: "#64748b", margin: "0 0 24px" }}>Error ref: {error.digest ?? "UNKNOWN"}</p>
          <button type="button" onClick={reset} style={{ height: 44, padding: "0 24px", borderRadius: 8, border: 0, background: "#0d468d", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
