import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { mentorRoutes } from "@/lib/portal/routes";

/** Shown inside the portal frame when a session id is not one of this mentor's sessions. */
export default function SessionNotFound() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-5 lg:pt-6 pb-24 md:pb-12">
      <Link href={`${mentorRoutes.sessions}?tab=past`} className="inline-flex items-center gap-1 text-label-md text-on-surface-variant hover:text-primary-container mb-4">
        <Icon name="arrow_back" size={18} />
        <span>Sessions</span>
      </Link>
      <section className="bg-surface-card rounded-xl shadow-sm px-6 py-12 flex flex-col items-center text-center">
        <span className="w-14 h-14 rounded-full bg-surface-container-low text-secondary flex items-center justify-center mb-3">
          <Icon name="search_off" size={28} />
        </span>
        <h1 className="text-title text-text-heading">Session not found</h1>
        <p className="text-body-md text-text-caption mt-1 max-w-md">This link may be old. Open the session again from Sessions.</p>
        <Link href={mentorRoutes.sessions} className="mt-4 h-10 px-4 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center hover:bg-primary-hover">
          Back to sessions
        </Link>
      </section>
    </div>
  );
}
