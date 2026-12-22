import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AcceptInviteForm } from "@/components/mentor/invite/AcceptInviteForm";
import { getInvitation } from "@/lib/mentor/invite";

export const metadata: Metadata = { title: "Accept invitation" };

/**
 * Mentor invitation (/accept-invite?token=…, Mentor PRD M-06). The token is checked on the server: an expired or
 * used link goes to its own page. `?google=mismatch` shows screen 6a (PROTOTYPE ONLY – remove before release).
 */
export default async function AcceptInvitePage({ searchParams }: { searchParams: Promise<{ token?: string; google?: string }> }) {
  const { token, google } = await searchParams;
  const invitation = await getInvitation(token);
  if (invitation.status === "expired") redirect("/invite-expired");
  if (invitation.status === "used") redirect("/invite-used");
  return <AcceptInviteForm email={invitation.email} token={token} googleMismatch={google === "mismatch"} />;
}
