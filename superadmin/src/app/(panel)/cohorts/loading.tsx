import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Cohorts loading skeleton (prototype `cohorts.html` skeleton): real title and column
 * headings, grey blocks for the data. Website: table with 3 rows. Mobile: 3 cards and the
 * grey "Create cohort" bar above the footer tabs.
 */
const COLUMNS = ["Cohort", "Dates", "Seats", "Applications", "Status", "Action"];

export default function CohortsLoading() {
  return (
    <SkeletonPage>
      <div className="max-w-5xl" aria-hidden="true">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-headline-sm lg:text-headline-md text-text-heading">Cohorts</p>
            <Sk className="h-4 w-72 max-w-full mt-2" />
          </div>
          <Sk className="h-11 w-36 shrink-0 hidden lg:block" />
        </div>

        {/* Website: table with the real column headings and 3 grey rows. */}
        <div className="hidden lg:block mt-6 bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-6 gap-4 px-4 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption">
            {COLUMNS.map((c, i) => (
              <span key={c} className={i === COLUMNS.length - 1 ? "text-right" : ""}>
                {c}
              </span>
            ))}
          </div>
          <div className="divide-y divide-border-subtle">
            {[0, 1, 2].map((i) => (
              <div key={i} className="grid grid-cols-6 gap-4 px-4 py-4 items-center">
                <Sk className="h-4 w-24" />
                <Sk className="h-4 w-36" />
                <Sk className="h-4 w-8" />
                <Sk className="h-4 w-8" />
                <Sk className="h-6 w-20 rounded-full" />
                <Sk className="h-9 w-9 justify-self-end" />
              </div>
            ))}
          </div>
        </div>

        {/* Mobile: 3 grey cards and a grey action bar. */}
        <div className="lg:hidden mt-5 flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <div className="flex justify-between">
                <Sk className="h-5 w-28" />
                <Sk className="h-8 w-8" />
              </div>
              <Sk className="h-4 w-40" />
              <Sk className="h-4 w-36" />
              <Sk className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
        <div className="lg:hidden fixed bottom-16 inset-x-0 bg-surface-card border-t border-border-subtle px-4 py-2">
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
