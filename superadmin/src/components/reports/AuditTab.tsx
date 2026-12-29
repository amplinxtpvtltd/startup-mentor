"use client";

/**
 * Audit log tab (SA-19; prototype `reports-settings.html`, Screen 28). Super Admin only, read-only.
 *
 * "Every decision, change and export: who did what, when and why."
 * Filters Person · Action · Date range (Last 30 days default; Last 7 / 90 days); website
 * drop-downs apply at once, mobile uses "Filters" + bottom sheet (Apply).
 * Website: table When · Who · Action · Details · Reason ("–" when none). Mobile: cards.
 * Newest first. There are no edit or delete buttons: the audit log is append-only.
 * Filters and page live in the address; the server filters and pages.
 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FiltersButton } from "@/components/ui/FiltersButton";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { formatDateTime, timeAgo } from "@/lib/datetime";
import type { AuditFilters, AuditPage } from "@/lib/reports/audit";
import { Pager } from "@/components/ui/Pager";
import { AUDIT_RANGE_OPTIONS, TAB_HINTS, auditFilterCount, auditHref } from "./reportRules";

export function AuditTab({ log, filters, pageSize, now }: { log: AuditPage; filters: AuditFilters; pageSize: number; now: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState(filters);

  const personOptions = [{ value: "all", label: "All" }, ...log.people];
  const actionOptions = [{ value: "all", label: "All" }, ...log.actions];

  /** New filters or page → new address → the server loads that part of the log. */
  function go(next: AuditFilters) {
    startTransition(() => router.replace(auditHref(next), { scroll: false }));
  }

  /** The three filter drop-downs; live on the website, a draft in the mobile sheet. */
  function filterFields(value: AuditFilters, onPick: (patch: Partial<AuditFilters>) => void, website: boolean) {
    const wrap = website ? "min-w-[180px]" : "";
    return (
      <>
        <div className={wrap}>
          <Select label="Person" options={personOptions} value={value.person} onChange={(e) => onPick({ person: e.target.value })} />
        </div>
        <div className={website ? "min-w-[200px]" : ""}>
          <Select label="Action" options={actionOptions} value={value.action} onChange={(e) => onPick({ action: e.target.value })} />
        </div>
        <div className={wrap}>
          <Select
            label="Date range"
            options={AUDIT_RANGE_OPTIONS}
            value={value.range}
            onChange={(e) => onPick({ range: e.target.value as AuditFilters["range"] })}
          />
        </div>
      </>
    );
  }

  /** "2 hours ago", with the exact IST time on hover and for screen readers' <time>. */
  const when = (at: number) => (
    <time dateTime={new Date(at).toISOString()} title={formatDateTime(at)}>
      {timeAgo(at, now)}
    </time>
  );

  return (
    <div>
      <p className="text-label-md lg:text-body-md text-primary-container mt-3">{TAB_HINTS.audit}</p>

      {/* Website filters: apply at once (and go back to page 1). */}
      <div className="hidden lg:flex flex-wrap items-end gap-4 mt-5">{filterFields(filters, (patch) => go({ ...filters, ...patch, page: 1 }), true)}</div>

      <FiltersButton
        count={auditFilterCount(filters)}
        onClick={() => {
          setDraft(filters);
          setSheetOpen(true);
        }}
      />

      <div aria-busy={pending} className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {log.rows.length === 0 ? (
          <div className="mt-5 bg-surface-card rounded-xl border border-border-subtle">
            <EmptyState icon="history" title="No entries found." description="Try different filters." />
          </div>
        ) : (
          <>
            {/* Website: table. */}
            <section aria-label="Audit log" className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface">
                    {["When", "Who", "Action", "Details", "Reason"].map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 text-label-sm text-text-caption">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {log.rows.map((r) => (
                    <tr key={r.id} className="animate-up">
                      <td className="px-4 py-4 text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">{when(r.at)}</td>
                      <td className="px-4 py-4 text-label-md text-text-heading whitespace-nowrap">{r.actorName}</td>
                      <td className="px-4 py-4 text-body-sm text-on-surface">{r.action}</td>
                      <td className="px-4 py-4 text-body-sm text-on-surface-variant break-words">{r.details}</td>
                      <td className="px-4 py-4 text-body-sm text-on-surface-variant break-words">{r.reason || "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Mobile: cards. */}
            <section aria-label="Audit log" className="lg:hidden mt-4 flex flex-col gap-3">
              {log.rows.map((r) => (
                <article key={r.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-1 animate-up">
                  <h2 className="text-title text-text-heading">{r.action}</h2>
                  <p className="text-body-sm text-on-surface-variant tabular-nums">
                    {r.actorName} · {when(r.at)}
                  </p>
                  <p className="text-body-sm text-on-surface break-words">{r.details}</p>
                  {r.reason && <p className="text-body-sm text-on-surface-variant break-words">Reason: {r.reason}</p>}
                </article>
              ))}
            </section>
          </>
        )}

        <Pager page={filters.page} pageSize={pageSize} total={log.total} disabled={pending} onPage={(page) => go({ ...filters, page })} />
      </div>

      {/* Mobile filters bottom sheet: changes apply on "Apply". */}
      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filters">
        <div className="flex flex-col gap-4">
          {filterFields(draft, (patch) => setDraft((d) => ({ ...d, ...patch })), false)}
          <Button
            className="w-full h-12"
            onClick={() => {
              setSheetOpen(false);
              go({ ...draft, page: 1 });
            }}
          >
            Apply
          </Button>
        </div>
      </Modal>
    </div>
  );
}
