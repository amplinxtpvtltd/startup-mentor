import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Monitoring loading skeleton, copied from the prototype (`monitoring.html`, Mentors variant):
 * real title and tab names, search box, then a table (website) or cards (phones).
 * A loading file cannot read the address, so the Mentors (default tab) shape is used for both tabs;
 * tab changes inside the page keep the current view while the next one loads.
 */
export default function MonitoringLoading() {
  return (
    <SkeletonPage>
      <div className="max-w-5xl">
        <p className="text-headline-sm lg:text-headline-md text-text-heading">Monitoring</p>
        <Sk className="h-4 w-80 max-w-full mt-2" />
        <div className="mt-5 flex gap-6 border-b border-border-subtle text-label-md text-on-surface-variant whitespace-nowrap">
          <span className="pb-3 border-b-2 border-transparent">Startups</span>
          <span className="pb-3 border-b-2 border-primary-container text-primary-container">Mentors</span>
          <span className="pb-3 border-b-2 border-transparent">Session feedback</span>
        </div>
        <Sk className="h-11 lg:h-10 w-full lg:max-w-sm mt-5" />

        {/* Website: table with 3 rows. */}
        <div className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-5 gap-4 px-4 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption">
            <span>Mentor</span>
            <span>Capacity</span>
            <span>Startups</span>
            <span>Sessions</span>
            <span className="text-right">Action</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {["w-28", "w-24", "w-32"].map((w) => (
              <div key={w} className="grid grid-cols-5 gap-4 px-4 py-4 items-center">
                <Sk className={`h-4 ${w}`} />
                <Sk className="h-4 w-28" />
                <Sk className="h-4 w-16" />
                <Sk className="h-4 w-20" />
                <Sk className="h-9 w-16 justify-self-end" />
              </div>
            ))}
          </div>
        </div>

        {/* Phones: 3 cards. */}
        <div className="lg:hidden mt-4 flex flex-col gap-3">
          {["w-36", "w-32", "w-40"].map((w) => (
            <div key={w} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <Sk className={`h-5 ${w}`} />
              <Sk className="h-4 w-52" />
              <Sk className="h-11 w-full" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonPage>
  );
}
