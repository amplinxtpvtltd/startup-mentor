/**
 * "You are offline" (Screen E4; prototype `code/superadmin/offline.html`).
 * "Try again" checks the connection: back online → the previous page on this site (or the
 * Dashboard); still offline → a short message. Go-live note (prototype): a service worker
 * should show this page when the network is down; this app has no service worker yet.
 * Shown without the panel frame (sign-in group), so it needs no session or data.
 */
import type { Metadata } from "next";
import { AuthShell, AuthStatus } from "@/components/auth/AuthShell";
import { OfflineRetry } from "@/components/auth/OfflineRetry";

export const metadata: Metadata = { title: "You are offline" };

export default function OfflinePage() {
  return (
    <AuthShell labelledBy="state-h">
      <AuthStatus id="state-h" icon="wifi_off" title="You are offline" actions={<OfflineRetry />}>
        Check your internet connection and try again.
      </AuthStatus>
    </AuthShell>
  );
}
