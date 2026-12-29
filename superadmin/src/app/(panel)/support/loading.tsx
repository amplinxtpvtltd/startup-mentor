import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Support inbox loading skeleton, copied from the prototype's skeleton (`support.html`):
 * real title, filter labels and column names; grey blocks for the data.
 * Website = two filters + 2 table rows; mobile = Filters button + 2 cards.
 */
export default function SupportLoading() {
  const head = "px-4 py-3 text-label-sm text-text-caption";
  return (
    <SkeletonPage>
      <div className="max-w-6xl">
        <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Support inbox</h1>
        <Sk className="h-4 w-80 max-w-full mt-2" />

        {/* Website filters. */}
        <div className="hidden lg:flex gap-4 mt-5">
          {["Status", "Role"].map((label) => (
            <div key={label} className="flex flex-col gap-1">
              <span className="text-label-md text-on-surface-variant">{label}</span>
              <Sk className="h-11 w-44" />
            </div>
          ))}
        </div>
        <Sk className="lg:hidden h-11 w-28 mt-5" />

        {/* Website table: 2 rows. */}
        <div className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-7 gap-4 border-b border-border-subtle bg-surface">
            {["From", "Role", "Page", "Time", "Message", "Status"].map((h) => (
              <span key={h} className={head}>
                {h}
              </span>
            ))}
            <span className={`${head} text-right`}>Action</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {["w-24", "w-32"].map((w) => (
              <div key={w} className="grid grid-cols-7 gap-4 px-4 py-4 items-center">
                <Sk className={`h-4 ${w}`} />
                <Sk className="h-4 w-16" />
                <Sk className="h-4 w-16" />
                <Sk className="h-4 w-20" />
                <Sk className="h-4 w-full" />
                <Sk className="h-6 w-16 rounded-full" />
                <Sk className="h-9 w-20 justify-self-end" />
              </div>
            ))}
          </div>
        </div>

        {/* Mobile cards: 2. */}
        <div className="lg:hidden mt-4 flex flex-col gap-3">
          {[
            ["w-40", "w-48", "w-full"],
            ["w-48", "w-44", "w-5/6"],
          ].map(([a, b, c]) => (
            <div key={a} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <Sk className={`h-5 ${a}`} />
              <Sk className={`h-4 ${b}`} />
              <Sk className={`h-4 ${c}`} />
              <Sk className="h-11 w-full" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonPage>
  );
}
