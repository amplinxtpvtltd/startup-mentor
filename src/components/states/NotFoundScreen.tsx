import Link from "next/link";
import { PageTitle } from "@/components/portal/page-title";
import { PortalShell } from "@/components/portal/PortalShell";
import { Icon } from "@/components/ui/Icon";
import { loginPath } from "@/lib/auth/routes";
import { MENTOR_SUPPORT_EMAIL } from "@/lib/mentor/config";
import { mentorRoutes, startupRoutes } from "@/lib/portal/routes";
import { PortalSessionProvider } from "@/lib/portal/session-context";
import type { PortalSession } from "@/lib/portal/types";
import { StateBrandHeader } from "./StateBrandHeader";
import { SignpostArt } from "./art";

/** The "404 Page not found" card. `dashboardHref` is set only for a signed-in person. */
function NotFoundCard({ dashboardHref }: { dashboardHref?: string }) {
  const signedIn = Boolean(dashboardHref);
  return (
    <div className={`flex-1 min-w-0 w-full px-4 sm:px-6 lg:px-8 pt-8 ${signedIn ? "" : "pb-0 md:pb-12"} flex items-center justify-center`}>
      <div className="w-full max-w-md flex flex-col items-center text-center py-6 sm:py-10">
        <div className="relative w-44 h-44 sm:w-48 sm:h-48 mb-6 flex items-center justify-center" aria-hidden="true">
          <div className="absolute inset-4 rounded-full bg-surface-container-low" />
          <SignpostArt />
        </div>
        <p className="text-display text-primary-container mb-1">404</p>
        <h1 className="text-headline-md text-text-heading mb-2">Page not found</h1>
        <p className="text-body-lg text-on-surface-variant mb-8 max-w-sm">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
        {/* Actions: stacked full width on phones, side by side on larger screens */}
        <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <Link href={dashboardHref ?? loginPath("mentor")} className="h-11 px-6 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center justify-center gap-2 shadow-sm hover:bg-primary-hover">
            <Icon name={signedIn ? "dashboard" : "login"} size={18} />
            <span>{signedIn ? "Go to dashboard" : "Go to login"}</span>
          </Link>
          {/* Only when a support address is set: an empty mail link would be a dead button */}
          {MENTOR_SUPPORT_EMAIL && (
          <a href={`mailto:${MENTOR_SUPPORT_EMAIL}?subject=${encodeURIComponent("Page not found")}`} className="h-11 px-5 rounded-lg text-primary-container text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-surface-container-low">
            <span>Contact support</span>
            <Icon name="arrow_forward" size={18} />
          </a>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The 404 page (Mentor PRD M-E1). Signed in (`session` given by the server): shown inside the portal frame with
 * "Go to dashboard". Signed out (no session): the brand header and "Go to login".
 *
 * The server decides, because only it knows whether the visitor is signed in. Until sign-in is connected,
 * `app/not-found.tsx` passes no session, so everyone sees the signed-out version.
 */
export function NotFoundScreen({ session }: { session?: PortalSession | null }) {
  if (session) {
    return (
      <PortalSessionProvider session={session}>
        <PortalShell>
          <PageTitle title="Page not found" />
          <NotFoundCard dashboardHref={session.role === "mentor" ? mentorRoutes.dashboard : startupRoutes.dashboard} />
        </PortalShell>
      </PortalSessionProvider>
    );
  }
  return (
    <div data-portal="mentor" className="flex-1 flex flex-col">
      <StateBrandHeader />
      <NotFoundCard />
    </div>
  );
}
