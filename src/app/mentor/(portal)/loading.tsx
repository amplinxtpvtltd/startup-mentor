/**
 * Shown while a Mentor page loads its data (Mentor PRD M-E11): grey blocks shaped like the page, so nothing jumps
 * when the data arrives. Next.js shows it automatically for every page inside the Mentor portal.
 * The shimmer stops for people who ask for less motion.
 */
function Bar({ className }: { className: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded ${className}`} />;
}

function Row() {
  return (
    <div className="bg-surface-card rounded-xl shadow-sm p-4 flex items-center gap-4">
      <Bar className="w-11 h-11 rounded-full! shrink-0" />
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <Bar className="h-4 w-3/4" />
        <Bar className="h-3 w-1/2" />
      </div>
      <Bar className="w-16 h-7 rounded-full! shrink-0" />
    </div>
  );
}

export default function MentorLoading() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8 pb-24 md:pb-12" aria-busy="true">
      <p className="sr-only">Loading…</p>
      <div className="flex flex-col gap-4">
        <Bar className="h-7 w-48 mb-2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Row key={i} />
        ))}
      </div>
    </div>
  );
}
