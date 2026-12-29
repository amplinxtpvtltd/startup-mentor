/**
 * Loading skeleton block: a grey shimmering box shaped like the content that is coming.
 * Used in each route's `loading.tsx`, which Next.js shows while the server page loads
 * its data (replaces the prototype's skeleton.js; no fake delay in production).
 * Decoration only, so hidden from screen readers; the loading wrapper says "Loading".
 */
export function Sk({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`sk ${className}`} />;
}

/**
 * Wrapper for a whole loading screen. `aria-busy` + a hidden "Loading" line tell
 * screen readers the page is on its way.
 */
export function SkeletonPage({ children }: { children: React.ReactNode }) {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        Loading
      </span>
      {children}
    </div>
  );
}

/** Ready-made skeleton for a list page: title, tabs, then a table of rows. */
export function ListPageSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <SkeletonPage>
      <Sk className="h-8 w-48 mb-2" />
      <Sk className="h-4 w-72 mb-6" />
      <div className="flex gap-4 mb-4">
        <Sk className="h-9 w-28" />
        <Sk className="h-9 w-28" />
        <Sk className="h-9 w-28" />
      </div>
      <div className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <Sk className="h-4 w-1/3" />
            <Sk className="h-4 w-1/5" />
            <Sk className="h-6 w-20" />
          </div>
        ))}
      </div>
    </SkeletonPage>
  );
}

/** Ready-made skeleton for a detail page: back line, title, two cards. */
export function DetailPageSkeleton() {
  return (
    <SkeletonPage>
      <Sk className="h-4 w-32 mb-4" />
      <Sk className="h-8 w-64 mb-6" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        <div className="lg:col-span-2 bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3">
          <Sk className="h-5 w-40" />
          <Sk className="h-4 w-full" />
          <Sk className="h-4 w-5/6" />
          <Sk className="h-4 w-2/3" />
        </div>
        <div className="bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3">
          <Sk className="h-5 w-28" />
          <Sk className="h-10 w-full" />
          <Sk className="h-10 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
