import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { loginPath } from "@/lib/auth/routes";
import { safeInternalPath } from "@/lib/safePath";
import { StateBrandHeader } from "./StateBrandHeader";

/**
 * "Your session has expired" (Mentor PRD M-E5): the person was logged out after 30 minutes of inactivity.
 * `from` is the page they were on; "Log in again" returns there after login. Only a plain path inside the portal is
 * accepted, so the link cannot be used to send someone to another site (open-redirect protection).
 */
export function SessionExpiredScreen({ from }: { from?: string | null }) {
  const next = safeInternalPath(from);
  const href = next ? `${loginPath("mentor")}${loginPath("mentor").includes("?") ? "&" : "?"}next=${encodeURIComponent(next)}` : loginPath("mentor");
  return (
    <div data-portal="mentor" className="isolate flex-1 flex flex-col sm:bg-surface-container-low" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <StateBrandHeader />
      <main className="flex-1 w-full px-4 sm:px-8 pt-4 pb-10 flex items-start sm:items-center justify-center">
        <section className="relative w-full max-w-md bg-surface-card rounded-xl shadow-sm sm:shadow-lg sm:shadow-primary/5 px-6 py-8 sm:p-10 flex flex-col items-center text-center overflow-hidden">
          <div className="hidden sm:block absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" aria-hidden="true" />
          {/* Icon: a clock with a small lock badge */}
          <div className="relative mb-6" aria-hidden="true">
            <div className="w-20 h-20 rounded-full bg-surface-container-low flex items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-surface-container-high flex items-center justify-center">
                <Icon name="schedule" size={32} filled className="text-primary-container" />
              </div>
            </div>
            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-secondary text-on-primary flex items-center justify-center shadow-sm">
              <Icon name="lock" size={16} filled />
            </span>
          </div>
          <h1 className="text-headline-md text-text-heading mb-2">Your session has expired</h1>
          <p className="text-body-lg text-on-surface-variant max-w-sm mb-8">For your security we logged you out after 30 minutes of inactivity.</p>
          <Link href={href} className="w-full h-11 px-6 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center justify-center gap-2 shadow-sm hover:bg-primary-hover">
            <Icon name="login" size={18} />
            <span>Log in again</span>
          </Link>
        </section>
      </main>
    </div>
  );
}
