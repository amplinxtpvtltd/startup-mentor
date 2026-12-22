import { PortalShell } from "@/components/portal/PortalShell";
// PROTOTYPE ONLY – remove before release: fake session.
import { DemoPortalSession } from "@/demo/DemoPortalSession";

/**
 * Frame for the logged-in Mentor pages (dashboard, startup requests, sessions,
 * find startups, profile, notifications, association ended). Joining screens
 * (onboarding wizard, approval status) are outside this group.
 *
 * PRODUCTION: make this a Server Component that
 *   1. reads the signed-in user from the token,
 *   2. redirects to /login if there is none or the role is not "mentor",
 *      and to the onboarding / approval screens while the mentor is not yet active,
 *   3. loads the access state + notifications and renders
 *      <PortalSessionProvider session={...}> around <PortalShell>.
 * Then delete `DemoPortalSession` (the `@/demo` folder).
 */
/**
 * Render these pages on every request, never at build time. Real pages depend on
 * the signed-in person, and the demo dates ("session in 10 minutes") must be
 * worked out when the page is opened, not frozen when the app was built.
 */
export const dynamic = "force-dynamic";

export default function MentorPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    // PROTOTYPE ONLY – remove before release
    <DemoPortalSession role="mentor">
      <PortalShell>{children}</PortalShell>
    </DemoPortalSession>
  );
}
