/**
 * Set a new password page (SA-09, Superadmin PRD §2.2; prototype `code/superadmin/reset-password.html`).
 * Opened from the reset link in the email: `/reset-password?token=…`.
 *
 * Server Component: checks the token with the backend BEFORE showing the form.
 *  - valid            → the form (New password, Confirm new password, Update password)
 *  - expired / used   → link problem card with "Ask for a new link"
 *  - backend failed   → generic error card with "Try again"
 * The page sends no referrer, so the token in the address is never passed to another site.
 */
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { LinkProblem } from "@/components/auth/LinkProblem";
import { SetPasswordForm } from "@/components/auth/SetPasswordForm";
import { authRoutes } from "@/lib/routes";
import { loadLinkToken } from "../link-token";
import { resetPasswordAction } from "./actions";

export const metadata: Metadata = { title: "Set a new password", referrer: "no-referrer" };

const HEADING_ID = "reset-heading";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  const link = await loadLinkToken("reset", token);

  return (
    <AuthShell labelledBy={HEADING_ID}>
      {link.state === "valid" ? (
        <SetPasswordForm kind="reset" token={link.token} action={resetPasswordAction} headingId={HEADING_ID} title="Set a new password" />
      ) : (
        <LinkProblem
          link="reset"
          problem={link.state}
          headingId={HEADING_ID}
          // "Try again" reloads this same link (only reached when the token looked valid).
          retryHref={typeof token === "string" ? `${authRoutes.resetPassword}?token=${encodeURIComponent(token)}` : authRoutes.resetPassword}
        />
      )}
    </AuthShell>
  );
}
