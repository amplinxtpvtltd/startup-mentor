import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Boot Camp loading skeleton, copied from the prototype (`boot-camp.html` data-skeleton):
 * real title and column names, grey blocks for the data. Table on website, cards on phones.
 */
export default function BootCampLoading() {
  const badgeWidths = ["w-20", "w-24", "w-16"];
  return (
    <SkeletonPage>
      <div className="max-w-5xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-headline-sm lg:text-headline-md text-text-heading">Boot Camp</p>
            <Sk className="h-4 w-96 max-w-full mt-2" />
          </div>
          <Sk className="h-11 w-36 shrink-0 hidden lg:block" />
        </div>

        {/* Website: table with 3 rows. */}
        <div className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-5 gap-4 px-4 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption">
            <span>Session</span>
            <span>When</span>
            <span>Registered</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {badgeWidths.map((w) => (
              <div key={w} className="grid grid-cols-5 gap-4 px-4 py-4 items-center">
                <Sk className="h-4 w-32" />
                <Sk className="h-4 w-40" />
                <Sk className="h-4 w-8" />
                <Sk className={`h-6 ${w} rounded-full!`} />
                <Sk className="h-9 w-16 justify-self-end" />
              </div>
            ))}
          </div>
        </div>

        {/* Phones: 3 cards and the fixed button bar. */}
        <div className="lg:hidden mt-4 flex flex-col gap-3">
          {badgeWidths.map((w) => (
            <div key={w} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <Sk className="h-5 w-3/4" />
              <Sk className="h-4 w-3/5" />
              <Sk className={`h-6 ${w} rounded-full!`} />
              <Sk className="h-11 w-full" />
            </div>
          ))}
        </div>
        <div className="lg:hidden fixed bottom-16 inset-x-0 bg-surface-card border-t border-border-subtle p-4">
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
