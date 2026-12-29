import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Users loading skeleton (prototype `users.html` skeleton): real title and tab names,
 * grey blocks for the count cards, table rows (website) and cards (mobile).
 */
export default function UsersLoading() {
  const rowWidths = [
    ["w-32", "w-40", "w-16", "w-20"],
    ["w-28", "w-44", "w-16", "w-20"],
    ["w-32", "w-40", "w-20", "w-24"],
  ] as const;
  return (
    <SkeletonPage>
      <div className="max-w-6xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Users</h1>
            <Sk className="h-4 w-96 max-w-full mt-2" />
          </div>
          <Sk className="h-11 w-32 shrink-0 hidden lg:block" />
        </div>
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Sk className="h-20" />
          <Sk className="h-20" />
          <Sk className="h-20" />
          <Sk className="h-20" />
          <Sk className="h-20 col-span-2 lg:col-span-1" />
        </div>
        <div className="mt-5 flex gap-6 border-b border-border-subtle text-label-md text-on-surface-variant whitespace-nowrap" aria-hidden="true">
          <span className="pb-3 border-b-2 border-primary-container text-primary-container">All</span>
          <span className="pb-3">Startups</span>
          <span className="pb-3">Mentors</span>
          <span className="pb-3">Investors</span>
        </div>
        {/* Website: table. */}
        <div className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-6 gap-4 px-4 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption" aria-hidden="true">
            <span>User</span>
            <span>Role</span>
            <span>Email</span>
            <span>Cohort</span>
            <span>Status</span>
            <span>Joined</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {rowWidths.map(([user, email, status, joined], i) => (
              <div key={i} className="grid grid-cols-6 gap-4 px-4 py-4 items-center">
                <Sk className={`h-4 ${user}`} />
                <Sk className="h-4 w-16" />
                <Sk className={`h-4 ${email}`} />
                <Sk className="h-4 w-16" />
                <Sk className={`h-6 ${status} rounded-full`} />
                <Sk className={`h-4 ${joined}`} />
              </div>
            ))}
          </div>
        </div>
        {/* Mobile: search + cards + fixed button. */}
        <div className="lg:hidden mt-4 flex flex-col gap-3">
          <Sk className="h-11 w-full" />
          {["w-3/4", "w-2/3"].map((w) => (
            <div key={w} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <Sk className={`h-5 ${w}`} />
              <Sk className="h-4 w-3/5" />
              <Sk className="h-6 w-20 rounded-full" />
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
