import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Mentors loading skeleton (prototype `mentors.html`): real title and tab names, then the
 * Invite table shape (website) or cards (mobile). The loading file cannot read the address,
 * so it always shows the Invite layout; the real tab replaces it in a moment.
 */
export default function MentorsLoading() {
  const rows = [
    ["w-52", "w-20", "w-16"],
    ["w-48", "w-24", "w-20"],
    ["w-52", "w-20", "w-20"],
  ] as const;
  return (
    <SkeletonPage>
      <div className="max-w-5xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Mentors</h1>
            <Sk className="h-4 w-96 max-w-full mt-2" />
          </div>
          <Sk className="h-11 w-36 shrink-0 hidden lg:block" />
        </div>
        <div className="mt-5 flex gap-6 border-b border-border-subtle text-label-md text-on-surface-variant whitespace-nowrap" aria-hidden="true">
          <span className="pb-3 border-b-2 border-primary-container text-primary-container">Invite</span>
          <span className="pb-3">Approve</span>
          <span className="pb-3">Association</span>
        </div>
        <div className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-4 gap-4 px-4 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption" aria-hidden="true">
            <span>Name</span>
            <span>Email</span>
            <span>Invited</span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {rows.map(([email, invited, status], i) => (
              <div key={i} className="grid grid-cols-4 gap-4 px-4 py-4 items-center">
                <Sk className="h-4 w-32" />
                <Sk className={`h-4 ${email}`} />
                <Sk className={`h-4 ${invited}`} />
                <Sk className={`h-6 ${status} rounded-full`} />
              </div>
            ))}
          </div>
        </div>
        <div className="lg:hidden mt-4 flex flex-col gap-3">
          <Sk className="h-11 w-full" />
          {["w-1/3", "w-2/5", "w-1/3"].map((w, i) => (
            <div key={i} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <Sk className="h-5 w-3/4" />
              <Sk className="h-4 w-3/5" />
              <Sk className={`h-4 ${w}`} />
              <Sk className="h-6 w-16 rounded-full" />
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
