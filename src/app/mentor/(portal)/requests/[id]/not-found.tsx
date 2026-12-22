import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { mentorRoutes } from "@/lib/portal/routes";

/** Shown inside the portal frame when a request id is not one of this mentor's assignments. */
export default function RequestNotFound() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-5 lg:pt-6 pb-24 md:pb-12">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-label-md min-w-0">
        <Link href={mentorRoutes.requests} className="inline-flex items-center gap-1 text-secondary hover:text-primary">
          <Icon name="arrow_back" size={18} />
          <span>Startup requests</span>
        </Link>
        <span className="text-outline-variant" aria-hidden="true">/</span>
        <span className="text-text-heading truncate" aria-current="page">Not found</span>
      </nav>
      <section className="bg-surface-card rounded-xl shadow-sm px-6 py-12 flex flex-col items-center text-center">
        <span className="w-14 h-14 rounded-full bg-surface-container-low text-secondary flex items-center justify-center mb-3">
          <Icon name="search_off" size={28} />
        </span>
        <h1 className="text-title text-text-heading">We couldn&apos;t find this startup</h1>
        <p className="text-body-md text-text-caption mt-1 max-w-sm">The link may be old, or the startup is no longer assigned to you.</p>
        <Link href={mentorRoutes.requests} className="mt-4 h-10 px-4 rounded-lg bg-primary-container text-on-primary text-label-md inline-flex items-center hover:bg-primary-hover">
          Back to startup requests
        </Link>
      </section>
    </div>
  );
}
