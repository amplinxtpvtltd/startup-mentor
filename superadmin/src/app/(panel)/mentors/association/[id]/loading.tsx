import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Association detail loading skeleton (prototype `association-detail.html`): real card
 * headings, grey blocks for data, and the Approve / Reject bar.
 */
export default function AssociationLoading() {
  const card = "bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3";
  return (
    <SkeletonPage>
      <div className="max-w-4xl flex flex-col gap-5">
        <Sk className="h-4 w-36 hidden lg:block" />
        <div className="flex flex-col gap-2">
          <div className="flex gap-3">
            <Sk className="h-7 w-52" />
            <Sk className="h-6 w-20 rounded-full" />
          </div>
          <Sk className="h-4 w-56" />
        </div>
        <div className={card} aria-hidden="true">
          <h2 className="text-title text-text-heading">Current association</h2>
          <Sk className="h-4 w-3/4" />
          <Sk className="h-4 w-32" />
        </div>
        <div className={card} aria-hidden="true">
          <h2 className="text-title text-text-heading">Documents</h2>
          <div className="flex justify-between">
            <Sk className="h-4 w-56" />
            <div className="flex gap-3">
              <Sk className="h-6 w-28 rounded-full" />
              <Sk className="h-4 w-10" />
            </div>
          </div>
        </div>
        <div className="hidden lg:flex items-center justify-between p-6 bg-surface-card rounded-xl border border-border-subtle">
          <Sk className="h-4 w-80 max-w-full" />
          <div className="flex gap-3">
            <Sk className="h-11 w-24" />
            <Sk className="h-11 w-24" />
          </div>
        </div>
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-surface-card border-t border-border-subtle p-4 flex flex-col gap-2">
          <Sk className="h-11 w-full" />
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
