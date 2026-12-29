import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Dashboard loading skeleton: same shape and row counts as the real page (prototype
 * `dashboard.html`), so nothing jumps when the data arrives.
 */
export default function DashboardLoading() {
  const card = "bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3";
  return (
    <SkeletonPage>
      <div className="max-w-5xl">
        <Sk className="h-8 w-40 mb-2" />
        <Sk className="h-4 w-52 mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 items-start">
          {/* Pending actions: 4 rows */}
          <div className={card}>
            <Sk className="h-5 w-36 mb-1" />
            {["w-56", "w-52", "w-36", "w-44"].map((w) => (
              <div key={w} className="flex justify-between gap-4">
                <Sk className={`h-4 ${w}`} />
                <Sk className="h-4 w-16" />
              </div>
            ))}
          </div>
          {/* Alerts: 2 rows */}
          <div className={card}>
            <Sk className="h-5 w-20 mb-1" />
            <Sk className="h-16 w-full" />
            <Sk className="h-12 w-full" />
          </div>
          {/* Applications by status: 7 rows */}
          <div className={card}>
            <div className="flex justify-between">
              <Sk className="h-5 w-44" />
              <Sk className="h-4 w-28" />
            </div>
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="flex justify-between">
                <Sk className="h-4 w-28" />
                <Sk className="h-4 w-6" />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-4 lg:gap-6">
            {/* Cohorts and Active mentors: 3 rows each */}
            {[0, 1].map((i) => (
              <div key={i} className={card}>
                <div className="flex justify-between">
                  <Sk className="h-5 w-28" />
                  <Sk className="h-4 w-24" />
                </div>
                <Sk className="h-4 w-60" />
                <Sk className="h-4 w-44" />
                <Sk className="h-4 w-56" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </SkeletonPage>
  );
}
