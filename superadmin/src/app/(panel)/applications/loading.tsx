import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Applications loading skeleton (prototype `applications.html`, Applications variant): real
 * title and tab names, the filter row, a table of grey rows on the website and stacked cards
 * on phones. (A loading file cannot read the address, so the default tab's shape is used.)
 */
const TAB_NAMES = ["Applications", "Selection rounds", "Final decision", "Profile edits", "Onboarding"];

export default function ApplicationsLoading() {
  return (
    <SkeletonPage>
      <div className="max-w-5xl">
        <p className="text-headline-sm lg:text-headline-md text-text-heading">Applications</p>
        <Sk className="h-4 w-96 max-w-full mt-2" />
        <Sk className="h-11 w-full lg:max-w-sm mt-4" />
        <div className="mt-5 flex gap-6 border-b border-border-subtle overflow-hidden text-label-md text-on-surface-variant whitespace-nowrap">
          {TAB_NAMES.map((name, i) => (
            <span key={name} className={`pb-3 border-b-2 ${i === 0 ? "border-primary-container text-primary-container" : "border-transparent"}`}>
              {name}
            </span>
          ))}
        </div>

        {/* Website: filters + table */}
        <div className="hidden lg:flex items-end gap-2 mt-5">
          {[
            ["Cohort", "w-28"],
            ["Status", "w-28"],
            ["Domain", "w-36"],
          ].map(([label, w]) => (
            <div key={label} className="flex flex-col gap-1">
              <span className="text-label-sm text-text-caption">{label}</span>
              <Sk className={`h-10 ${w}`} />
            </div>
          ))}
        </div>
        <div className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-6 gap-4 px-4 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption">
            <span>Startup</span>
            <span>Domain</span>
            <span>Cohort</span>
            <span>Submitted</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="grid grid-cols-6 gap-4 px-4 py-4 items-center">
                <Sk className="h-4 w-32" />
                <Sk className="h-4 w-28" />
                <Sk className="h-4 w-16" />
                <Sk className="h-4 w-16" />
                <Sk className="h-6 w-20 rounded-full" />
                <Sk className="h-9 w-16 justify-self-end" />
              </div>
            ))}
          </div>
        </div>

        {/* Phone: Filters button + cards */}
        <div className="lg:hidden mt-4 flex flex-col gap-3">
          <Sk className="h-11 w-full" />
          {["w-3/4", "w-2/3", "w-4/5"].map((w) => (
            <div key={w} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <Sk className={`h-5 ${w}`} />
              <Sk className="h-4 w-3/5" />
              <Sk className="h-4 w-2/5" />
              <Sk className="h-6 w-24 rounded-full" />
              <Sk className="h-11 w-full" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonPage>
  );
}
