import { PortalShell } from "@/components/portal/PortalShell";
import { getPortalSession } from "@/lib/portal/session";
import { PortalSessionProvider } from "@/lib/portal/session-context";

/**
 * Frame for the logged-in Startup pages (dashboard, application, onboarding,
 * boot camp, mentors, investor connect, profile). The registration wizard is
 * outside this group: it has its own frame because the startup has not
 * submitted yet.
 *
 * It reads the signed-in startup on the server (`getPortalSession`), which sends
 * anyone who is not a signed-in startup to the login page, and gives the access
 * state and notifications to every page below through `PortalSessionProvider`.
 */
/**
 * Render these pages on every request, never at build time. The pages depend on
 * the signed-in person, so they must be worked out when the page is opened,
 * not frozen when the app was built.
 */
export const dynamic = "force-dynamic";

export default async function StartupPortalLayout({ children }: { children: React.ReactNode }) {
  const session = await getPortalSession("startup");
  return (
    <PortalSessionProvider session={session}>
      <PortalShell>{children}</PortalShell>
    </PortalSessionProvider>
  );
}
