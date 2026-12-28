import { PortalShell } from "@/components/portal/PortalShell";
import { getPortalSession } from "@/lib/portal/session";
import { PortalSessionProvider } from "@/lib/portal/session-context";

/**
 * Frame for the logged-in Mentor pages (dashboard, startup requests, sessions,
 * find startups, profile, notifications, association ended). Joining screens
 * (onboarding wizard, approval status) are outside this group.
 *
 * It reads the signed-in mentor on the server (`getPortalSession`), which sends
 * anyone who is not a signed-in mentor to the login page (and a mentor who is not
 * yet active to the onboarding / approval screens), and gives the access state and
 * notifications to every page below through `PortalSessionProvider`.
 */
/**
 * Render these pages on every request, never at build time. The pages depend on
 * the signed-in person, so they must be worked out when the page is opened,
 * not frozen when the app was built.
 */
export const dynamic = "force-dynamic";

export default async function MentorPortalLayout({ children }: { children: React.ReactNode }) {
  const session = await getPortalSession("mentor");
  return (
    <PortalSessionProvider session={session}>
      <PortalShell>{children}</PortalShell>
    </PortalSessionProvider>
  );
}
