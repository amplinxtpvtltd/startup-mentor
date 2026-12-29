import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Reports & Settings loading skeleton, copied from the prototype's Reports skeleton
 * (`reports-settings.html`): real title, tab names and filter labels; grey blocks for data.
 * A loading file cannot read `?tab=`, so it always shows the Reports layout (the default tab).
 */
export default function ReportsSettingsLoading() {
  const label = "text-label-md text-on-surface-variant";
  return (
    <SkeletonPage>
      <div className="max-w-6xl">
        <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Reports &amp; Settings</h1>
        <Sk className="h-4 w-80 max-w-full mt-2" />
        <div className="mt-5 flex gap-6 border-b border-border-subtle text-label-md text-on-surface-variant whitespace-nowrap overflow-hidden">
          <span className="pb-3 border-b-2 border-primary-container text-primary-container">Reports</span>
          <span className="pb-3 border-b-2 border-transparent">Team and roles</span>
          <span className="pb-3 border-b-2 border-transparent">Audit log</span>
        </div>

        {/* Website filters: Cohort · Status · Domain · Date range. */}
        <div className="hidden lg:grid grid-cols-4 gap-4 mt-5">
          {["Cohort", "Status", "Domain", "Date range"].map((name) => (
            <div key={name} className="flex flex-col gap-1">
              <span className={label}>{name}</span>
              <Sk className="h-11 w-full" />
            </div>
          ))}
        </div>
        <Sk className="lg:hidden h-11 w-28 mt-5" />

        {/* Report picker. */}
        <div className="flex flex-col gap-1 mt-5">
          <span className={label}>Report</span>
          <Sk className="h-11 w-full lg:w-64" />
        </div>

        {/* Website table: 3 rows. */}
        <div className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-2 gap-4 px-4 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption">
            <span>Cohort</span>
            <span className="text-right">Applications</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {["w-10", "w-8", "w-10"].map((w, i) => (
              <div key={i} className="grid grid-cols-2 gap-4 px-4 py-4">
                <Sk className="h-4 w-24" />
                <Sk className={`h-4 justify-self-end ${w}`} />
              </div>
            ))}
          </div>
        </div>

        {/* Mobile: 3 cards and the two export buttons. */}
        <div className="lg:hidden mt-4 flex flex-col gap-3">
          {["w-28", "w-24", "w-28"].map((w, i) => (
            <div key={i} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex justify-between">
              <Sk className="h-5 w-24" />
              <Sk className={`h-5 ${w}`} />
            </div>
          ))}
          <Sk className="h-11 w-full" />
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
