import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Profile edit loading skeleton (prototype `profile-edit-detail.html`): real title and
 * column headings, grey blocks for the values, and the action bar.
 */
export default function ProfileEditLoading() {
  return (
    <SkeletonPage>
      <div className="max-w-5xl flex flex-col gap-5">
        <Sk className="h-4 w-40 hidden lg:block" />
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-headline-sm lg:text-headline-md text-text-heading">Profile edit</p>
          <Sk className="h-6 w-20 rounded-full" />
        </div>
        <Sk className="h-4 w-64 -mt-3" />
        {/* Website: comparison table */}
        <div className="hidden lg:block bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-3 gap-4 px-4 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption">
            <span>Field</span>
            <span>Current</span>
            <span>Requested</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {[
              ["w-28", "w-36", "w-44"],
              ["w-24", "w-40", "w-32"],
            ].map((row) => (
              <div key={row.join()} className="grid grid-cols-3 gap-4 px-4 py-4">
                {row.map((w) => (
                  <Sk key={w} className={`h-4 ${w}`} />
                ))}
              </div>
            ))}
          </div>
        </div>
        {/* Phone: one card per field */}
        <div className="lg:hidden flex flex-col gap-3">
          {["w-32", "w-24"].map((w) => (
            <div key={w} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <Sk className={`h-5 ${w}`} />
              <span className="text-label-md text-on-surface-variant">Current</span>
              <Sk className="h-4 w-44" />
              <span className="text-label-md text-on-surface-variant">Requested</span>
              <Sk className="h-4 w-52" />
            </div>
          ))}
        </div>
        <div className="hidden lg:flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Sk className="h-11 w-24" />
          <Sk className="h-11 w-28" />
        </div>
        <Sk className="h-4 w-64" />
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-surface-card border-t border-border-subtle p-4 flex flex-col gap-2">
          <Sk className="h-11 w-full" />
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
