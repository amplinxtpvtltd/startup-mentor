import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { mentorRoutes } from "@/lib/portal/routes";

/** Shown inside the portal frame when a startup id is not in the directory. */
export default function StartupNotFound() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-5 lg:pt-8 pb-24 md:pb-12">
      <Link href={mentorRoutes.startups} className="inline-flex items-center gap-1.5 mb-5 text-label-md text-primary-container hover:underline">
        <Icon name="arrow_back" size={18} />
        <span>Find startups</span>
      </Link>
      <section className="bg-surface-card rounded-xl shadow-sm px-6 py-12 flex flex-col items-center text-center">
        <span className="w-14 h-14 rounded-full bg-surface-container-low text-secondary flex items-center justify-center mb-3">
          <Icon name="search_off" size={28} />
        </span>
        <h1 className="text-title text-text-heading">Startup not found</h1>
        <p className="text-body-md text-text-caption mt-1 max-w-sm">This startup isn&apos;t in the directory any more, or the link is wrong.</p>
        <Link href={mentorRoutes.startups} className="mt-4 h-10 px-4 rounded-lg bg-primary-container text-on-primary text-label-md hover:bg-primary-hover inline-flex items-center">
          Browse startups
        </Link>
      </section>
    </div>
  );
}
