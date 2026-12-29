import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Application detail loading skeleton: same shape as the prototype's skeleton
 * (`application-detail.html`): real card headings, grey blocks for the data, and the
 * action bar (right-aligned on the website, fixed at the bottom on phones).
 */
export default function ApplicationDetailLoading() {
  const card = "bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3";
  return (
    <SkeletonPage>
      <div className="max-w-6xl flex flex-col gap-5">
        <Sk className="h-4 w-40 hidden lg:block" />
        <div className="flex flex-wrap items-center gap-3">
          <Sk className="h-8 w-64" />
          <Sk className="h-6 w-24 rounded-full" />
          <Sk className="h-6 w-20 rounded-full" />
          <Sk className="h-6 w-36 rounded-full" />
        </div>
        <Sk className="h-4 w-36 -mt-3" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className={card}>
              <p className="text-title text-text-heading">Startup</p>
              {["w-3/4", "w-2/3", "w-1/3", "w-1/2", "w-3/5"].map((w) => (
                <Sk key={w} className={`h-4 ${w}`} />
              ))}
            </div>
            <div className={card}>
              <p className="text-title text-text-heading">Founders</p>
              <Sk className="h-4 w-5/6" />
              <Sk className="h-4 w-4/5" />
              <Sk className="h-4 w-44" />
            </div>
            <div className={card}>
              <p className="text-title text-text-heading">Business profile</p>
              <Sk className="h-4 w-full" />
              <Sk className="h-4 w-11/12" />
              <Sk className="h-4 w-2/3" />
            </div>
          </div>
          <div className="lg:col-span-4">
            <div className="bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-4">
              <p className="text-title text-text-heading">Documents</p>
              {["w-32", "w-36", "w-24", "w-28"].map((w) => (
                <div key={w} className="flex justify-between">
                  <div className="flex flex-col gap-2">
                    <Sk className={`h-4 ${w}`} />
                    <Sk className="h-6 w-24 rounded-full" />
                  </div>
                  <Sk className="h-4 w-12" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="hidden lg:flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Sk className="h-11 w-48" />
          <Sk className="h-11 w-24" />
          <Sk className="h-11 w-28" />
        </div>
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-surface-card border-t border-border-subtle p-4 flex flex-col gap-2">
          <Sk className="h-11 w-full" />
          <Sk className="h-11 w-full" />
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
