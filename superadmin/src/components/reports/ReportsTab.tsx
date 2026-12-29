"use client";

/**
 * Reports tab (SA-19; prototype `reports-settings.html`, Screen 26).
 *
 * Filters: Cohort · Status (cohort status) · Domain · Date range; website drop-downs apply at
 * once, mobile uses a "Filters" button + bottom sheet (Apply). Then the Report picker
 * ("Applications by cohort" · "Mentoring sessions" · "Mentor capacity"), a table (cards on
 * mobile) and "Export CSV" / "Export Excel" — "Exports contain personal data and are logged."
 *
 * All filters live in the address; the server builds the report. Export calls a server action
 * that re-checks the role, builds the file on the server and writes the audit row; this
 * component only saves the returned file. Export buttons are hidden for read-only roles.
 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { exportReportAction } from "@/app/(panel)/reports-settings/actions";
import { FiltersButton } from "@/components/ui/FiltersButton";
import type { ExportFile, ExportFormat, ReportFilterOptions, ReportFilters, ReportTable } from "@/lib/reports/reports";
import { PHASE_OPTIONS, REPORT_OPTIONS, REPORT_RANGE_OPTIONS, TAB_HINTS, reportFilterCount, reportsHref } from "./reportRules";

/** File types the browser is allowed to save (anything else from the server is refused). */
const SAFE_MIME: Record<ExportFormat, string> = {
  csv: "text/csv;charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
const OUTLINE_BTN = "h-11 px-5 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md disabled:opacity-60 disabled:cursor-not-allowed";

/** Saves the server-built file through a temporary link (no data is kept in the browser). */
function saveFile(file: ExportFile, format: ExportFormat): void {
  const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: SAFE_MIME[format] }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function ReportsTab({
  options,
  filters,
  table,
  canExport,
}: {
  options: ReportFilterOptions;
  filters: ReportFilters;
  table: ReportTable;
  canExport: boolean;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Mobile sheet: a draft of the filters, applied only on "Apply".
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState(filters);

  const cohortOptions = [{ value: "all", label: "All" }, ...options.cohorts.map((c) => ({ value: c.id, label: c.name }))];
  const domainOptions = [{ value: "all", label: "All" }, ...options.domains.map((d) => ({ value: d.id, label: d.name }))];
  const reportName = REPORT_OPTIONS.find((r) => r.value === filters.report)?.label ?? "";

  /** New filters → new address → the server builds the matching report. */
  function go(next: ReportFilters) {
    setError(null);
    startTransition(() => router.replace(reportsHref(next), { scroll: false }));
  }

  /** "Export CSV" / "Export Excel". */
  function exportAs(format: ExportFormat) {
    setError(null);
    setExporting(format);
    startTransition(async () => {
      const result = await exportReportAction({ ...filters }, format);
      setExporting(null);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      saveFile(result.data, format);
      showToast(`${format === "csv" ? "CSV" : "Excel"} file for "${reportName}" downloaded. This export was logged.`);
    });
  }

  /** The four filter drop-downs; `value`/`onPick` differ between website (live) and sheet (draft). */
  function filterFields(value: ReportFilters, onPick: (patch: Partial<ReportFilters>) => void) {
    return (
      <>
        <Select label="Cohort" options={cohortOptions} value={value.cohort} onChange={(e) => onPick({ cohort: e.target.value })} />
        <Select
          label="Status"
          options={PHASE_OPTIONS}
          value={value.status}
          onChange={(e) => onPick({ status: e.target.value as ReportFilters["status"] })}
        />
        <Select label="Domain" options={domainOptions} value={value.domain} onChange={(e) => onPick({ domain: e.target.value })} />
        <Select
          label="Date range"
          options={REPORT_RANGE_OPTIONS}
          value={value.range}
          onChange={(e) => onPick({ range: e.target.value as ReportFilters["range"] })}
        />
      </>
    );
  }

  const exportButtons = (full: boolean) => (
    <>
      <button type="button" onClick={() => exportAs("csv")} disabled={exporting !== null} aria-busy={exporting === "csv"} className={`${OUTLINE_BTN} ${full ? "w-full" : ""}`}>
        Export CSV
      </button>
      <button type="button" onClick={() => exportAs("xlsx")} disabled={exporting !== null} aria-busy={exporting === "xlsx"} className={`${OUTLINE_BTN} ${full ? "w-full" : ""}`}>
        Export Excel
      </button>
    </>
  );

  return (
    <div>
      <p className="text-label-md lg:text-body-md text-primary-container mt-3">{canExport ? TAB_HINTS.reports : "Pick a report and filter it."}</p>

      {/* Website filters: four drop-downs, apply at once. */}
      <div className="hidden lg:grid grid-cols-4 gap-4 mt-5">{filterFields(filters, (patch) => go({ ...filters, ...patch }))}</div>

      {/* Mobile: Filters button (bottom sheet). */}
      <FiltersButton
        count={reportFilterCount(filters)}
        onClick={() => {
          setDraft(filters);
          setSheetOpen(true);
        }}
      />

      {/* Report picker + export buttons (website: side by side). */}
      <div className="mt-5 flex flex-col gap-1">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="w-full lg:w-auto lg:min-w-[260px]">
            <Select
              label="Report"
              options={REPORT_OPTIONS}
              value={filters.report}
              onChange={(e) => go({ ...filters, report: e.target.value as ReportFilters["report"] })}
            />
          </div>
          {canExport && <div className="hidden lg:flex items-center gap-2">{exportButtons(false)}</div>}
        </div>
        {canExport && <p className="hidden lg:block text-body-sm text-on-surface-variant text-right">Exports contain personal data and are logged.</p>}
      </div>

      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}

      <div aria-busy={pending && exporting === null} className={pending && exporting === null ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {table.rows.length === 0 ? (
          <div className="mt-5 bg-surface-card rounded-xl border border-border-subtle">
            <EmptyState icon="query_stats" title="No data for these filters." description="Try different filters." />
          </div>
        ) : (
          <>
            {/* Website: table. Numbers are right-aligned. */}
            <section aria-label="Report" className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">{reportName}</caption>
                <thead>
                  <tr className="border-b border-border-subtle bg-surface">
                    {table.columns.map((c) => (
                      <th key={c.label} scope="col" className={`px-4 py-3 text-label-sm text-text-caption ${c.numeric ? "text-right" : ""}`}>
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {table.rows.map((row) => (
                    <tr key={row.id} className="animate-up">
                      {row.cells.map((cell, i) => (
                        <td
                          key={i}
                          className={`px-4 py-4 ${i === 0 ? "text-label-md text-text-heading" : "text-body-md text-on-surface tabular-nums"} ${table.columns[i]?.numeric ? "text-right" : ""}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Mobile: cards. Two columns = name + value; more = name + "Column: value · …". */}
            <section aria-label="Report" className="lg:hidden mt-4 flex flex-col gap-3">
              {table.rows.map((row) => (
                <article key={row.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-1 animate-up">
                  {table.columns.length === 2 ? (
                    <div className="flex items-center justify-between gap-4">
                      <h2 className="text-title text-text-heading">{row.cells[0]}</h2>
                      <div className="flex items-baseline gap-1 shrink-0">
                        <span className="text-title text-on-surface tabular-nums">{row.cells[1]}</span>
                        <span className="text-body-sm text-on-surface-variant">{table.columns[1]?.label}</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h2 className="text-title text-text-heading">{row.cells[0]}</h2>
                      <p className="text-body-sm text-on-surface-variant tabular-nums">
                        {row.cells
                          .slice(1)
                          .map((cell, i) => `${table.columns[i + 1]?.label ?? ""}: ${cell}`)
                          .join(" · ")}
                      </p>
                    </>
                  )}
                </article>
              ))}
            </section>
          </>
        )}
      </div>

      {/* Mobile export buttons under the list. */}
      {canExport && (
        <div className="lg:hidden mt-4 flex flex-col gap-2">
          {exportButtons(true)}
          <p className="text-body-sm text-on-surface-variant">Exports contain personal data and are logged.</p>
        </div>
      )}

      {/* Mobile filters bottom sheet: changes apply on "Apply". */}
      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filters">
        <div className="flex flex-col gap-4">
          {filterFields(draft, (patch) => setDraft((d) => ({ ...d, ...patch })))}
          <Button
            className="w-full h-12"
            onClick={() => {
              setSheetOpen(false);
              go(draft);
            }}
          >
            Apply
          </Button>
        </div>
      </Modal>
    </div>
  );
}
