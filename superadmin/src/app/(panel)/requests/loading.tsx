import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Requests inbox loading skeleton (prototype `requests.html` skeleton): the real title,
 * tab labels and column headings, with grey blocks for the data. Website: filter bar +
 * table of 5 rows. Mobile: Filters button + 5 cards. Same shape as the page, so nothing jumps.
 */
const TAB_LABELS = ["Startup → Mentor", "Investor → Startup", "Mentor → Startup", "Change or cancel"];
const FILTERS = [
  { label: "Status", w: "w-28" },
  { label: "Date", w: "w-28" },
  { label: "Startup", w: "w-36" },
  { label: "Mentor", w: "w-36" },
  { label: "Investor", w: "w-36" },
];
const COLUMNS = ["Startup", "Mentor", "Mentor capacity", "Received", "Status", "Action"];
const ROW_WIDTHS = ["w-44", "w-48", "w-40", "w-44", "w-36"];
const CARD_WIDTHS = ["w-3/4", "w-4/5", "w-2/3", "w-3/4", "w-3/5"];

export default function RequestsLoading() {
  return (
    <SkeletonPage>
      <div className="max-w-6xl" aria-hidden="true">
        <p className="text-headline-sm lg:text-headline-md text-text-heading">Requests inbox</p>
        <Sk className="h-4 w-80 max-w-full mt-2 mb-5" />
        <div className="flex gap-6 border-b border-border-subtle mb-5 overflow-hidden whitespace-nowrap text-label-md text-text-caption">
          {TAB_LABELS.map((label, i) => (
            <span key={label} className={`pb-3 ${i === 0 ? "border-b-2 border-primary-container text-primary-container" : ""}`}>
              {label}
            </span>
          ))}
        </div>

        {/* Website: filter labels with grey fields, then the table with 5 grey rows. */}
        <div className="hidden lg:flex gap-3 mb-5">
          {FILTERS.map((f) => (
            <div key={f.label}>
              <p className="text-label-sm text-text-caption mb-1">{f.label}</p>
              <Sk className={`h-10 ${f.w}`} />
            </div>
          ))}
        </div>
        <div className="hidden lg:block bg-surface-card rounded-xl border border-border-subtle overflow-hidden">
          <div className="grid grid-cols-6 gap-4 px-4 py-3 border-b border-border-subtle bg-surface text-label-sm text-text-caption">
            {COLUMNS.map((c, i) => (
              <span key={c} className={i === COLUMNS.length - 1 ? "text-right" : ""}>
                {c}
              </span>
            ))}
          </div>
          <div className="divide-y divide-border-subtle">
            {ROW_WIDTHS.map((w, i) => (
              <div key={i} className="grid grid-cols-6 gap-4 px-4 py-4 items-center">
                <Sk className={`h-4 ${w}`} />
                <Sk className="h-4 w-24" />
                <Sk className="h-4 w-28" />
                <Sk className="h-4 w-20" />
                <Sk className="h-6 w-20 rounded-full" />
                <Sk className="h-10 w-16 justify-self-end" />
              </div>
            ))}
          </div>
        </div>

        {/* Mobile: grey Filters button and 5 grey cards. */}
        <div className="lg:hidden flex flex-col gap-3">
          <Sk className="h-11 w-full" />
          {CARD_WIDTHS.map((w, i) => (
            <div key={i} className="bg-surface-card rounded-xl border border-border-subtle p-4 flex flex-col gap-2">
              <Sk className={`h-5 ${w}`} />
              <Sk className="h-4 w-1/2" />
              <Sk className="h-4 w-1/3" />
              <Sk className="h-6 w-20 rounded-full" />
              <Sk className="h-11 w-full" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonPage>
  );
}
