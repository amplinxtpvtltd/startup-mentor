/**
 * "Your session has expired" (Screen E3; prototype `code/superadmin/session-expired.html`).
 * Shown after the server ended an idle (30 minutes) or expired session. One action: "Log in",
 * which starts the full sign-in again (password + emailed code).
 * Static Server Component; light blue page background as in the prototype.
 */
import type { Metadata } from "next";
import { AuthLinkButton, AuthShell, AuthStatus } from "@/components/auth/AuthShell";
import { authRoutes } from "@/lib/routes";

export const metadata: Metadata = { title: "Session expired" };

export default function SessionExpiredPage() {
  return (
    <AuthShell labelledBy="state-h" background="soft">
      <AuthStatus
        id="state-h"
        icon="schedule"
        title="Your session has expired"
        actions={<AuthLinkButton href={authRoutes.login}>Log in</AuthLinkButton>}
      >
        For your security you were logged out. Log in again to continue.
      </AuthStatus>
    </AuthShell>
  );
}
