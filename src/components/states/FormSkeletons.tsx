/**
 * Loading skeletons for the two joining wizards and their result screens (they have no portal frame,
 * so the portal skeleton does not cover them). Grey blocks shaped like the page, so nothing jumps
 * when it arrives. The shimmer stops for people who ask for less motion.
 */
function Bar({ className }: { className: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded ${className}`} />;
}

/** A wizard step: top bar, stepper, card with fields, bottom action bar. */
export function WizardSkeleton() {
  return (
    <div className="contents" aria-busy="true">
      <p className="sr-only" role="status">Loading…</p>
      <div className="bg-surface-card border-b border-border-subtle">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Bar className="h-8 w-44" />
          <Bar className="h-4 w-28" />
        </div>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3">
          <Bar className="h-6 w-full" />
        </div>
      </div>
      <div className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-32">
        <div className="bg-surface-card rounded-xl shadow-sm p-5 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Bar className="h-7 w-56 max-w-full" />
            <Bar className="h-4 w-72 max-w-full" />
          </div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Bar className="h-4 w-32" />
              <Bar className="h-12 w-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="fixed bottom-0 inset-x-0 bg-surface-card border-t border-border-subtle">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between">
          <Bar className="h-11 w-24" />
          <Bar className="h-11 w-28" />
        </div>
      </div>
    </div>
  );
}

/** A single centred card: "application submitted" and "approval status". */
export function ResultSkeleton() {
  return (
    <div className="flex-1 w-full flex items-center justify-center px-4 py-8" aria-busy="true">
      <p className="sr-only" role="status">Loading…</p>
      <div className="w-full max-w-lg bg-surface-card rounded-xl shadow-sm p-8 flex flex-col items-center gap-4">
        <Bar className="w-20 h-20 rounded-full!" />
        <Bar className="h-7 w-56 max-w-full" />
        <Bar className="h-4 w-full" />
        <Bar className="h-4 w-4/5" />
        <Bar className="h-11 w-full mt-4" />
      </div>
    </div>
  );
}
