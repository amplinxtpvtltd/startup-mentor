"use client";

/**
 * Monitoring → Session feedback tab (SA-06 / Screen 22; prototype `monitoring.html` #panel-feedback).
 *
 * Read-only. Grey info banner (ratings are AmpliNxt-only, PRD §9) · filters Mentor / Startup / Rating
 * (website: three drop-downs that apply at once; phones: "Filters" button with a count, opening a bottom
 * sheet whose choices apply on "Apply") · table on website, cards on phones · pager.
 * Filters live in the address and the server filters (Rating matches either side's rating).
 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import type { FilterOption, SessionFeedbackRow } from "@/lib/monitoring";
import { Pager } from "@/components/ui/Pager";
import { monitoringHref } from "./query";

/** The three filters; "" = All. */
interface Filters {
  mentor: string;
  startup: string;
  rating: string;
}

const RATING_OPTIONS = [5, 4, 3, 2, 1].map((r) => ({ value: String(r), label: `${r} of 5` }));

/** "4 of 5" (or "Not rated yet" when that side has not rated). */
const ratingText = (rating: number | null) => (rating === null ? "Not rated yet" : `${rating} of 5`);

export function FeedbackPanel({
  rows,
  total,
  page,
  pageSize,
  mentors,
  startups,
  filters,
}: {
  rows: SessionFeedbackRow[];
  total: number;
  page: number;
  pageSize: number;
  mentors: FilterOption[];
  startups: FilterOption[];
  /** Current filters from the address ("" = All). */
  filters: Filters;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sheetOpen, setSheetOpen] = useState(false);
  const activeCount = [filters.mentor, filters.startup, filters.rating].filter(Boolean).length;

  const mentorOptions = mentors.map((m) => ({ value: m.id, label: m.name }));
  const startupOptions = startups.map((s) => ({ value: s.id, label: s.name }));

  /** Address of the feedback tab for a set of filters and page. */
  function hrefFor(next: Filters, nextPage = 1): string {
    return monitoringHref({
      tab: "session-feedback",
      mentor: next.mentor || undefined,
      startup: next.startup || undefined,
      rating: next.rating ? Number(next.rating) : undefined,
      page: nextPage,
    });
  }

  /** Applies filters (server reloads the list; page goes back to 1). */
  function apply(next: Filters) {
    startTransition(() => router.replace(hrefFor(next)));
  }

  return (
    <div>
      <div role="note" className="mt-4 flex items-start gap-2 px-4 py-3 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface">
        <Icon name="info" size={20} className="text-primary-container shrink-0" />
        <p className="text-body-sm">Only AmpliNxt sees these ratings. Mentors and startups never see each other&apos;s rating.</p>
      </div>

      {/* Website: three filters side by side, applied at once. */}
      <div className="hidden lg:flex flex-wrap items-end gap-4 mt-5">
        <div className="min-w-[180px]">
          <Select label="Mentor" placeholder="All" options={mentorOptions} value={filters.mentor} onChange={(e) => apply({ ...filters, mentor: e.target.value })} />
        </div>
        <div className="min-w-[180px]">
          <Select label="Startup" placeholder="All" options={startupOptions} value={filters.startup} onChange={(e) => apply({ ...filters, startup: e.target.value })} />
        </div>
        <div className="min-w-[160px]">
          <Select label="Rating" placeholder="All" options={RATING_OPTIONS} value={filters.rating} onChange={(e) => apply({ ...filters, rating: e.target.value })} />
        </div>
      </div>

      {/* Phones: Filters button (with how many are on) opens the bottom sheet. */}
      <Button variant="secondary" icon="tune" onClick={() => setSheetOpen(true)} className="lg:hidden mt-4 w-full border-primary-container! text-primary-container!">
        Filters
        {activeCount > 0 && (
          <span className="min-w-5 h-5 px-1.5 rounded-full bg-primary-container text-on-primary text-label-sm inline-flex items-center justify-center">
            <span className="sr-only">, active: </span>
            {activeCount}
          </span>
        )}
      </Button>

      <div aria-busy={pending} className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {rows.length === 0 ? (
          <div className="mt-5 bg-surface-card rounded-xl border border-border-subtle">
            {activeCount > 0 ? (
              <EmptyState icon="filter_alt_off" title="No feedback found." description="Try different filters." />
            ) : (
              <EmptyState icon="reviews" title="No feedback yet." description="Ratings appear here after mentoring sessions are completed." />
            )}
          </div>
        ) : (
          <>
            {/* Website: table. */}
            <section aria-label="Session feedback list" className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface">
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Session</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Startup</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Mentor</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Mentor&apos;s rating of the startup</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Startup&apos;s rating of the session</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {rows.map((f) => (
                    <tr key={f.sessionId} className="animate-up">
                      <td className="px-4 py-4 align-top text-label-md text-text-heading">{f.sessionTitle}</td>
                      <td className="px-4 py-4 align-top text-body-sm text-on-surface-variant whitespace-nowrap">{f.startupName}</td>
                      <td className="px-4 py-4 align-top text-body-sm text-on-surface-variant whitespace-nowrap">{f.mentorName}</td>
                      <td className="px-4 py-4 align-top text-body-sm text-on-surface-variant">
                        <Rating rating={f.mentorRating} comment={f.mentorComment} />
                      </td>
                      <td className="px-4 py-4 align-top text-body-sm text-on-surface-variant">
                        <Rating rating={f.startupRating} comment={f.startupComment} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Phones: one card per session. */}
            <section aria-label="Session feedback list" className="lg:hidden mt-4 flex flex-col gap-3">
              {rows.map((f) => (
                <article key={f.sessionId} className="animate-up bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2">
                  <h2 className="text-title text-text-heading">{f.sessionTitle}</h2>
                  <p className="text-body-sm text-on-surface-variant">
                    {f.startupName} · {f.mentorName}
                  </p>
                  <CardRating label="Mentor’s rating" rating={f.mentorRating} comment={f.mentorComment} />
                  <CardRating label="Startup’s rating" rating={f.startupRating} comment={f.startupComment} />
                </article>
              ))}
            </section>
          </>
        )}

        <Pager page={page} pageSize={pageSize} total={total} label="Session feedback pages" hrefFor={(p) => hrefFor(filters, p)} />
      </div>

      <FiltersSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        initial={filters}
        mentorOptions={mentorOptions}
        startupOptions={startupOptions}
        onApply={(next) => {
          setSheetOpen(false);
          apply(next);
        }}
      />
    </div>
  );
}

/** Table cell: "4 of 5 · comment". */
function Rating({ rating, comment }: { rating: number | null; comment: string | null }) {
  return (
    <>
      <span className="text-label-md text-on-surface tabular-nums">{ratingText(rating)}</span>
      {comment && <> · {comment}</>}
    </>
  );
}

/** Card block: "Mentor's rating: 4 of 5" then the comment. */
function CardRating({ label, rating, comment }: { label: string; rating: number | null; comment: string | null }) {
  return (
    <div className="flex flex-col gap-0.5 pt-2 border-t border-border-subtle">
      <p className="text-label-md text-on-surface tabular-nums">
        {label}: {ratingText(rating)}
      </p>
      {comment && <p className="text-body-sm text-on-surface-variant">{comment}</p>}
    </div>
  );
}

/** Phone filters bottom sheet: choices stay local until "Apply" (as in the prototype). */
function FiltersSheet({
  open,
  onClose,
  initial,
  mentorOptions,
  startupOptions,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  initial: Filters;
  mentorOptions: { value: string; label: string }[];
  startupOptions: { value: string; label: string }[];
  onApply: (next: Filters) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Filters" size="sm">
      <SheetForm initial={initial} mentorOptions={mentorOptions} startupOptions={startupOptions} onApply={onApply} />
    </Modal>
  );
}

/** The sheet's form; mounted only while open, so it starts from the current filters each time. */
function SheetForm({
  initial,
  mentorOptions,
  startupOptions,
  onApply,
}: {
  initial: Filters;
  mentorOptions: { value: string; label: string }[];
  startupOptions: { value: string; label: string }[];
  onApply: (next: Filters) => void;
}) {
  const [draft, setDraft] = useState<Filters>(initial);
  return (
    <div className="flex flex-col gap-4">
      <Select label="Mentor" placeholder="All" options={mentorOptions} value={draft.mentor} onChange={(e) => setDraft({ ...draft, mentor: e.target.value })} />
      <Select label="Startup" placeholder="All" options={startupOptions} value={draft.startup} onChange={(e) => setDraft({ ...draft, startup: e.target.value })} />
      <Select label="Rating" placeholder="All" options={RATING_OPTIONS} value={draft.rating} onChange={(e) => setDraft({ ...draft, rating: e.target.value })} />
      <Button className="w-full" onClick={() => onApply(draft)}>
        Apply
      </Button>
    </div>
  );
}
