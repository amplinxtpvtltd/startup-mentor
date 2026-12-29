import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AcceptInviteForm } from "@/components/mentor/invite/AcceptInviteForm";
import { findInvitation, googleReady } from "@/lib/auth/flow";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = { title: "Accept invitation" };

/**
 * Mentor invitation (/accept-invite?token=…, Mentor PRD M-06). The token is checked on the server: an expired or
 * used link goes to its own page.
 */
export default async function AcceptInvitePage({ searchParams }: { searchParams: Promise<{ token?: string | string[]; google?: string }> }) {
  const query = await searchParams;
  const token = typeof query.token === "string" ? query.token : undefined;
  const invitation = await findInvitation(createServiceClient(), token);
  // The token goes along, so "Request a new invitation" can say which one.
  if (invitation.status === "expired") redirect(`/invite-expired${token ? `?token=${encodeURIComponent(token)}` : ""}`);
  if (invitation.status === "used") redirect("/invite-used");
  return <AcceptInviteForm email={invitation.email} token={token} googleReady={await googleReady()} wrongGoogleAccount={query.google === "mismatch"} />;
}
