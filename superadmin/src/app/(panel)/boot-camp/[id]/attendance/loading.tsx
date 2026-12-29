import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Boot Camp attendance loading skeleton, copied from the prototype (`boot-camp-attendance.html`):
 * back link, title + badge, sub-line, "Registered startups" card with 3 rows, Save button.
 */
export default function AttendanceLoading() {
  return (
    <SkeletonPage>
      <div className="max-w-4xl flex flex-col gap-5">
        <Sk className="h-4 w-40 hidden lg:block" />
        <div className="flex flex-col gap-2">
          <div className="flex gap-3">
            <Sk className="h-7 w-52" />
            <Sk className="h-6 w-24 rounded-full!" />
          </div>
          <Sk className="h-4 w-64" />
        </div>
        <div className="bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="px-5 py-4 border-b border-border-subtle">
            <p className="text-title text-text-heading">Registered startups</p>
          </div>
          <div className="hidden lg:grid grid-cols-3 gap-4 px-5 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption">
            <span>Startup</span>
            <span>Registered</span>
            <span className="text-right">Attended</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {["w-48", "w-52", "w-44"].map((w) => (
              <div key={w} className="grid grid-cols-3 gap-4 px-5 py-4 items-center">
                <Sk className={`h-4 ${w}`} />
                <Sk className="h-4 w-20" />
                <Sk className="h-5 w-5 justify-self-end" />
              </div>
            ))}
          </div>
        </div>
        <div className="hidden lg:flex justify-end">
          <Sk className="h-11 w-40" />
        </div>
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-surface-card border-t border-border-subtle p-4">
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
