import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Mentor monitoring detail loading skeleton, copied from the prototype (`mentor-detail.html`):
 * back link, avatar + name, then the three cards with their real headings.
 */
export default function MentorMonitoringLoading() {
  const card = "bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3";
  return (
    <SkeletonPage>
      <div className="max-w-5xl flex flex-col gap-5">
        <Sk className="h-4 w-40 hidden lg:block" />
        <div className="flex items-center gap-4">
          <Sk className="w-11 h-11 lg:w-12 lg:h-12 rounded-full! shrink-0" />
          <div className="flex flex-col gap-2">
            <Sk className="h-6 w-44" />
            <Sk className="h-4 w-56" />
          </div>
        </div>
        <div className={card}>
          <p className="text-title text-text-heading">Assigned startups and sessions</p>
          <Sk className="h-4 w-64 max-w-full" />
          <Sk className="h-4 w-72 max-w-full" />
          <Sk className="h-4 w-80 max-w-full" />
        </div>
        <div className={card}>
          <p className="text-title text-text-heading">Feedback</p>
          <Sk className="h-4 w-72 max-w-full" />
          <Sk className="h-4 w-64 max-w-full" />
        </div>
        <div className={card}>
          <p className="text-title text-text-heading">Completions and early closures</p>
          <Sk className="h-4 w-32" />
          <Sk className="h-4 w-32" />
        </div>
      </div>
    </SkeletonPage>
  );
}
