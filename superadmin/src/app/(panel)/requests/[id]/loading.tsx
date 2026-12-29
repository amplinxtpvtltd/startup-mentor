import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Request detail loading skeleton (prototype `request-detail.html` skeleton, session
 * request layout): real card headings, grey blocks for the data, and the action bar
 * (website: under the cards; mobile: fixed at the bottom).
 */
const CARD = "bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3";

export default function RequestDetailLoading() {
  return (
    <SkeletonPage>
      <div className="max-w-6xl flex flex-col gap-5" aria-hidden="true">
        <Sk className="h-4 w-36 hidden lg:block" />
        <div className="flex items-center gap-3">
          <Sk className="h-8 w-56" />
          <Sk className="h-6 w-20 rounded-full" />
        </div>
        <Sk className="h-4 w-32 -mt-3" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className={CARD}>
              <p className="text-title text-text-heading">Startup</p>
              <div className="flex items-center gap-3">
                <Sk className="w-11 h-11 rounded-full" />
                <div className="flex-1 flex flex-col gap-2">
                  <Sk className="h-4 w-44" />
                  <Sk className="h-3 w-60" />
                </div>
              </div>
              {["w-4/5", "w-full", "w-full", "w-3/4", "w-5/6"].map((w, i) => (
                <Sk key={i} className={`h-4 ${w}`} />
              ))}
            </div>
            <div className={CARD}>
              <p className="text-title text-text-heading">Agenda</p>
              <Sk className="h-4 w-full" />
              <Sk className="h-4 w-2/3" />
              <div className="flex gap-2">
                <Sk className="h-7 w-28 rounded-full" />
                <Sk className="h-7 w-28 rounded-full" />
              </div>
            </div>
            <div className={CARD}>
              <p className="text-title text-text-heading">Primary contact (visible to AmpliNxt only)</p>
              <Sk className="h-4 w-72 max-w-full" />
            </div>
          </div>
          <div className="lg:col-span-4 flex flex-col gap-4">
            <div className={CARD}>
              <p className="text-title text-text-heading">Mentor</p>
              <div className="flex items-center gap-3">
                <Sk className="w-11 h-11 rounded-full" />
                <div className="flex-1 flex flex-col gap-2">
                  <Sk className="h-4 w-32" />
                  <Sk className="h-3 w-40" />
                </div>
              </div>
              <Sk className="h-2 w-full rounded-full" />
              <Sk className="h-3 w-28" />
            </div>
            <Sk className="h-4 w-full" />
          </div>
        </div>
        <div className="hidden lg:flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Sk className="h-11 w-28" />
          <Sk className="h-11 w-28" />
        </div>
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-surface-card border-t border-border-subtle p-4 flex flex-col gap-2">
          <Sk className="h-11 w-full" />
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
