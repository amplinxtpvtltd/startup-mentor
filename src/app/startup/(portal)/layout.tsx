import { PortalShell } from "@/components/portal/PortalShell";
// PROTOTYPE ONLY – remove before release: fake session + the "Prototype only" unlock box.
import { DemoPortalSession } from "@/demo/DemoPortalSession";
import { DemoUnlockBox } from "@/demo/DemoUnlockBox";

/**
 * Frame for the logged-in Startup pages (dashboard, application, onboarding,
 * boot camp, mentors, investor connect, profile). The registration wizard is
 * outside this group: it has its own frame because the startup has not
 * submitted yet.
 *
 * PRODUCTION: make this a Server Component that
 *   1. reads the signed-in user from the token,
 *   2. redirects to /login if there is none or the role is not "startup",
 *   3. loads the access state + notifications and renders
 *      <PortalSessionProvider session={...}> around <PortalShell>.
 * Then delete `DemoPortalSession` and `DemoUnlockBox` (the `@/demo` folder).
 */
/**
 * Render these pages on every request, never at build time. Real pages depend on
 * the signed-in person, and the demo dates ("3 days from today") must be worked
 * out when the page is opened, not frozen when the app was built.
 */
export const dynamic = "force-dynamic";

export default function StartupPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    // PROTOTYPE ONLY – remove before release
    <DemoPortalSession role="startup">
      <PortalShell menuFooter={<DemoUnlockBox /> /* PROTOTYPE ONLY – remove before release */}>{children}</PortalShell>
    </DemoPortalSession>
  );
}
