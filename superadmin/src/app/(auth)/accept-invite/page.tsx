/**
 * Accept invitation page (SA-10, Superadmin PRD §2.2; prototype `code/superadmin/accept-invite.html`).
 * Opened from the invitation email a Super Admin sends (Reports & Settings → Team and roles):
 * `/accept-invite?token=…`.
 *
 * Server Component: checks the token with the backend BEFORE showing the form. The name,
 * email and role come from the server's record of the invitation, never from the address.
 *  - valid            → "Welcome, <first name>", role line, Email (locked), New password, Confirm password
 *  - expired / used   → link problem card (Screen 4b) with "Go to login"
 *  - backend failed   → generic error card with "Try again"
 * The two-step setup step (QR code / authenticator app) is not here: removed 11 Dec 2026.
 * The page sends no referrer, so the token in the address is never passed to another site.
 */
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { LinkProblem } from "@/components/auth/LinkProblem";
import { SetPasswordForm } from "@/components/auth/SetPasswordForm";
import { ROLE_LABEL, type AdminRole } from "@/lib/auth/rbac";
import { authRoutes } from "@/lib/routes";
import { loadLinkToken } from "../link-token";
import { acceptInviteAction } from "./actions";

export const metadata: Metadata = { title: "Accept invitation", referrer: "no-referrer" };

const HEADING_ID = "invite-heading";

/** Screen label of the invited role; unknown values are not shown (no raw database text on screen). */
function roleLabel(role: string | undefined): string | null {
  // Own keys only ("toString" etc. from the object prototype must not count as a role).
  return role && Object.hasOwn(ROLE_LABEL, role) ? ROLE_LABEL[role as AdminRole] : null;
}

export default async function AcceptInvitePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  const link = await loadLinkToken("invite", token);

  if (link.state !== "valid") {
    return (
      <AuthShell labelledBy={HEADING_ID}>
        <LinkProblem
          link="invite"
          problem={link.state}
          headingId={HEADING_ID}
          // "Try again" reloads this same link (only reached when the token looked valid).
          retryHref={typeof token === "string" ? `${authRoutes.acceptInvite}?token=${encodeURIComponent(token)}` : authRoutes.acceptInvite}
        />
      </AuthShell>
    );
  }

  // "Welcome, Sanjay": first word of the invited name; plain "Welcome" when the server sent no name.
  const firstName = link.fullName?.trim().split(/\s+/)[0];
  const role = roleLabel(link.role);

  return (
    <AuthShell labelledBy={HEADING_ID}>
      <SetPasswordForm
        kind="invite"
        token={link.token}
        action={acceptInviteAction}
        headingId={HEADING_ID}
        title={firstName ? `Welcome, ${firstName}` : "Welcome"}
        intro={
          role
            ? `You were invited to the AmpliNxt Super Admin portal as ${role}.`
            : "You were invited to the AmpliNxt Super Admin portal."
        }
        email={link.email}
      />
    </AuthShell>
  );
}
