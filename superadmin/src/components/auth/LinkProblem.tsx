/**
 * What a reset-password or invitation page shows instead of its form when the emailed
 * link cannot be used (prototype `accept-invite.html` Screen 4b, "link expired").
 *
 *   expired  the link is too old, or missing / malformed (treated the same: ask for a new one)
 *   used     the link was already used once (one-time links)
 *   error    the server could not check the link: generic message + "Try again"
 *
 * The reset-password prototype has no expired screen; it uses the same layout with
 * reset wording, and its action leads to "Forgot password?" so a new link can be requested.
 */
import { AuthLinkButton, AuthStatus } from "./AuthShell";
import { GENERIC_ERROR } from "@/lib/backend";
import { authRoutes } from "@/lib/routes";

export type LinkProblemKind = "expired" | "used" | "error";

/** Heading and text per link type and problem. */
const COPY = {
  invite: {
    expired: { title: "This invitation link has expired", text: "Ask a Super Admin to send you a new invitation." },
    used: { title: "This invitation was already used", text: "Your account is set up. Log in with your email and password." },
  },
  reset: {
    expired: { title: "This reset link has expired", text: "Ask for a new link to reset your password." },
    used: { title: "This reset link was already used", text: "Ask for a new link if you still need to reset your password." },
  },
} as const;

export function LinkProblem({
  link,
  problem,
  headingId,
  retryHref,
}: {
  link: "reset" | "invite";
  problem: LinkProblemKind;
  headingId: string;
  /** For "error": the same page address, to try again. */
  retryHref: string;
}) {
  // The server could not check the link (backend down / not connected yet). Nothing is leaked.
  if (problem === "error") {
    return (
      <AuthStatus
        id={headingId}
        icon="cloud_off"
        title="Something went wrong"
        actions={<AuthLinkButton href={retryHref}>Try again</AuthLinkButton>}
      >
        {GENERIC_ERROR}
      </AuthStatus>
    );
  }

  const copy = COPY[link][problem];
  // Invitation: only a Super Admin can send a new one, so the way on is the login page.
  // Reset: the person can ask for a new link themselves.
  const action =
    link === "reset" ? (
      <AuthLinkButton href={authRoutes.forgotPassword} variant="outline">
        Ask for a new link
      </AuthLinkButton>
    ) : (
      <AuthLinkButton href={authRoutes.login} variant="outline">
        Go to login
      </AuthLinkButton>
    );

  return (
    <AuthStatus id={headingId} icon="link_off" title={copy.title} actions={action}>
      {copy.text}
    </AuthStatus>
  );
}
