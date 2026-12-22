import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";

/** Shown inside the portal frame when a mentor id does not exist (for example a removed profile). */
export default function MentorNotFound() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-label-md">
          <Link href={startupRoutes.mentors} className="text-text-caption hover:text-primary-container flex items-center gap-1">
            <Icon name="arrow_back" size={18} />
            Mentors
          </Link>
          <span className="text-text-caption" aria-hidden="true">/</span>
          <span className="text-text-heading" aria-current="page">Not found</span>
        </nav>
        <section className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-6 sm:p-10 text-center flex flex-col items-center">
          <h2 className="text-title text-text-heading">Mentor not found</h2>
          <p className="text-body-md text-text-caption mt-1">This profile may have been removed.</p>
          <Link href={startupRoutes.mentors} className="mt-4 h-11 px-5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-2">
            Back to mentors
          </Link>
        </section>
      </div>
    </div>
  );
}
