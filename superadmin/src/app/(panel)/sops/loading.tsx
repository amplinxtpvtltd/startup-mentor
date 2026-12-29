import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * SOPs loading skeleton, copied from the prototype's skeleton (`sops.html`): real title and
 * column names, grey blocks for the data. Website = 3 table rows; mobile = 3 cards and the
 * fixed "Upload SOP" bar above the footer tabs.
 */
export default function SopsLoading() {
  const head = "px-6 py-3 text-label-sm text-text-caption";
  return (
    <SkeletonPage>
      <div className="max-w-5xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-headline-sm lg:text-headline-md text-text-heading">SOPs</h1>
            <Sk className="h-4 w-96 max-w-full mt-2" />
          </div>
          <Sk className="h-11 w-32 shrink-0 hidden lg:block" />
        </div>

        {/* Website: table with 3 rows. */}
        <div className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-5 gap-4 border-b border-border-subtle bg-surface">
            <span className={head}>SOP</span>
            <span className={head}>Version</span>
            <span className={head}>Updated</span>
            <span className={head}>Status</span>
            <span className={`${head} text-right`}>Action</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {[
              ["w-44", "w-24", "w-20", "w-20"],
              ["w-48", "w-24", "w-20", "w-20"],
              ["w-52", "w-20", "w-16", "w-32"],
            ].map(([title, updated, status, action]) => (
              <div key={title} className="grid grid-cols-5 gap-4 px-6 py-4 items-center">
                <Sk className={`h-4 ${title}`} />
                <Sk className="h-4 w-10" />
                <Sk className={`h-4 ${updated}`} />
                <Sk className={`h-6 rounded-full ${status}`} />
                <Sk className={`h-9 justify-self-end ${action}`} />
              </div>
            ))}
          </div>
        </div>

        {/* Mobile: 3 cards + fixed action bar. */}
        <div className="lg:hidden mt-4 flex flex-col gap-3">
          {["w-3/4", "w-2/3", "w-3/4"].map((w, i) => (
            <div key={i} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <Sk className={`h-5 ${w}`} />
              <Sk className="h-4 w-32" />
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
