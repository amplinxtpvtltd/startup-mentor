/**
 * "No access" (Screen E2; prototype `code/superadmin/no-access.html`).
 * `requireSection()` sends a signed-in team member here when their role may not open a page
 * (for example a Viewer opening Team and roles). The server decides access (RBAC, then RLS in
 * the database); hiding menu items is not the security.
 *
 * One action: "Go to dashboard" (the prototype offers no Log out here, so none is added).
 * Shown without the panel frame: this route lives in the sign-in group, so it renders even
 * when the session could not be loaded.
 */
import type { Metadata } from "next";
import { AuthLinkButton, AuthShell, AuthStatus } from "@/components/auth/AuthShell";
import { adminRoutes } from "@/lib/routes";

export const metadata: Metadata = { title: "No access" };

export default function NoAccessPage() {
  return (
    <AuthShell labelledBy="state-h">
      <AuthStatus
        id="state-h"
        icon="lock"
        title="You do not have access to this page"
        actions={<AuthLinkButton href={adminRoutes.dashboard} className="sm:w-auto px-6">Go to dashboard</AuthLinkButton>}
      >
        Your role cannot open this page. Ask a Super Admin if you need access.
      </AuthStatus>
    </AuthShell>
  );
}
