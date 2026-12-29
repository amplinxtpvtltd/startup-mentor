import type { Metadata } from "next";
import { InviteStatusPage } from "@/components/mentor/invite/InviteStatusPage";
import { RequestNewInvite } from "@/components/mentor/invite/RequestNewInvite";

export const metadata: Metadata = { title: "Invitation expired" };

/** Shown when a mentor opens an invitation link older than 7 days (/invite-expired). */
export default async function InviteExpiredPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return (
    <InviteStatusPage
      title="This invitation has expired"
      text="Invitations are valid for 7 days. Ask AmpliNxt to send a new one."
      illustration={
        <>
          <rect x="6" y="16" width="40" height="28" rx="4" fill="#d7e2ff" stroke="#003068" strokeWidth="2.5" />
          <path d="M8 18L26 32L44 18" stroke="#003068" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
          <circle cx="46" cy="40" r="12" fill="#ffffff" stroke="#216772" strokeWidth="2.5" />
          <path d="M46 34V40L50 42" stroke="#216772" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
        </>
      }
    >
      <RequestNewInvite token={typeof token === "string" ? token : undefined} />
    </InviteStatusPage>
  );
}
