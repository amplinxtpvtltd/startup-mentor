/**
 * "Page not found" (Screen E1; prototype `code/superadmin/not-found.html`).
 * Next.js shows this, with HTTP 404, for any address that does not exist and whenever a page
 * calls `notFound()` (unknown id). One action: "Go to dashboard" (signed-out people are sent
 * to the login page from there by the proxy).
 * Shown as a centred card without the panel frame, so it works with or without a session.
 */
import type { Metadata } from "next";
import { AuthLinkButton, AuthShell, AuthStatus } from "@/components/auth/AuthShell";
import { adminRoutes } from "@/lib/routes";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <AuthShell labelledBy="state-h">
      <AuthStatus
        id="state-h"
        icon="search_off"
        title="Page not found"
        actions={<AuthLinkButton href={adminRoutes.dashboard} className="sm:w-auto px-6">Go to dashboard</AuthLinkButton>}
      >
        This page does not exist or was moved.
      </AuthStatus>
    </AuthShell>
  );
}
