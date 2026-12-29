import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Mentor review loading skeleton (prototype `mentor-review.html`): real card headings,
 * grey blocks for the data, and the decision buttons (website: row; mobile: fixed stack).
 */
export default function MentorReviewLoading() {
  const card = "bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3";
  return (
    <SkeletonPage>
      <div className="max-w-5xl flex flex-col gap-5">
        <Sk className="h-4 w-36 hidden lg:block" />
        <div className="flex items-center gap-3">
          <Sk className="w-12 h-12 rounded-full" />
          <div className="flex flex-col gap-2">
            <div className="flex gap-3">
              <Sk className="h-7 w-48" />
              <Sk className="h-6 w-28 rounded-full" />
            </div>
            <Sk className="h-4 w-32" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 items-start" aria-hidden="true">
          <div className="lg:col-span-2 flex flex-col gap-4">
            <div className={card}>
              <h2 className="text-title text-text-heading">Professional details</h2>
              <Sk className="h-4 w-4/5" />
              <Sk className="h-4 w-2/5" />
            </div>
            <div className={card}>
              <h2 className="text-title text-text-heading">Expertise</h2>
              <div className="flex gap-2">
                <Sk className="h-7 w-28 rounded-full" />
                <Sk className="h-7 w-20 rounded-full" />
                <Sk className="h-7 w-28 rounded-full" />
              </div>
            </div>
            <div className={card}>
              <h2 className="text-title text-text-heading">Engagement model</h2>
              <Sk className="h-4 w-3/5" />
            </div>
            <div className={card}>
              <h2 className="text-title text-text-heading">Contact (visible to AmpliNxt only)</h2>
              <Sk className="h-4 w-3/4" />
            </div>
          </div>
          <div className={`${card} gap-4`}>
            <h2 className="text-title text-text-heading">Signed documents</h2>
            {[0, 1].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <Sk className="h-4 w-full" />
                <div className="flex justify-between">
                  <Sk className="h-6 w-28 rounded-full" />
                  <Sk className="h-4 w-10" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="hidden lg:flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Sk className="h-11 w-28" />
          <Sk className="h-11 w-36" />
          <Sk className="h-11 w-24" />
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
