"use client";

/**
 * Cohorts (SA-12, Superadmin PRD §6.2; prototype `cohorts.html`, Screens 10, 10a–10c).
 *
 * Layout:
 *  - title + one line; "Create cohort" button on the right (website);
 *  - website: table in a white card (Cohort + Default tag, Dates, Seats, Applications, Status, ⋮);
 *  - mobile: stacked cards, and "Create cohort" fixed above the footer tabs.
 * Row menu (⋮): Set as default (open, not default) · Clear default (default) · Edit ·
 *   Disable (open) or Enable (disabled).
 * Rules (PRD §6.2 / §8): one default at a time; a disabled cohort can't be the default;
 *   name unique; start before end; seats ≥ 1. The server re-checks all of them.
 *
 * Rows arrive sorted by the server (default, open, disabled). Every change runs a server
 * action; the page then re-renders with the saved data (nothing is pretended locally).
 * Menus and Create are hidden for roles without edit access.
 */
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { setCohortDefaultAction, setCohortStatusAction } from "@/app/(panel)/cohorts/actions";
import { RowMenu, type RowMenuItem } from "@/components/ui/RowMenu";
import { GENERIC_ERROR, type ActionResult } from "@/lib/backend";
import type { Cohort } from "@/lib/cohorts";
import { CohortFormModal } from "./CohortFormModal";
import { DisableCohortModal } from "./DisableCohortModal";
import { windowText } from "./rules";

/** Which create / edit pop-up is open. */
type FormState = { mode: "create" } | { mode: "edit"; cohort: Cohort } | null;

export function CohortsView({ cohorts, canEdit }: { cohorts: Cohort[]; canEdit: boolean }) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState<FormState>(null);
  const [disabling, setDisabling] = useState<Cohort | null>(null);
  // Error of a one-click change (Set / Clear default, Enable), shown above the list.
  const [quickError, setQuickError] = useState<string | null>(null);

  /** Runs a one-click change and shows a toast or the error. */
  function quick(run: () => Promise<ActionResult>, done: string) {
    setQuickError(null);
    startTransition(async () => {
      try {
        const result = await run();
        if (result.ok) showToast(done);
        else setQuickError(result.message);
      } catch {
        // Network failure while calling the server: nothing was saved.
        setQuickError(GENERIC_ERROR);
      }
    });
  }

  /** Row menu items for one cohort (see the rules in the file header). */
  function menuItems(c: Cohort): RowMenuItem[] {
    const items: RowMenuItem[] = [];
    if (c.status === "open" && !c.isDefault) {
      items.push({ label: "Set as default", onSelect: () => quick(() => setCohortDefaultAction({ id: c.id, on: true }), `${c.name} is now the default cohort`) });
    }
    if (c.isDefault) {
      items.push({ label: "Clear default", onSelect: () => quick(() => setCohortDefaultAction({ id: c.id, on: false }), "Default cohort cleared") });
    }
    items.push({ label: "Edit", onSelect: () => setForm({ mode: "edit", cohort: c }) });
    if (c.status === "open") items.push({ label: "Disable", danger: true, onSelect: () => setDisabling(c) });
    else items.push({ label: "Enable", onSelect: () => quick(() => setCohortStatusAction({ id: c.id, status: "open" }), "Cohort enabled") });
    return items;
  }

  const editing = form?.mode === "edit" ? form.cohort : null;
  // Other cohorts' names, for the fast unique-name check in the form.
  const otherNames = cohorts.filter((c) => c.id !== editing?.id).map((c) => c.name);
  const openCreate = () => setForm({ mode: "create" });

  return (
    <div className="max-w-5xl">
      {/* Title area: the only place the page title appears. Main button on the right (website). */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Cohorts</h1>
          <p className="text-body-md text-on-surface-variant mt-1">Manage programme cohorts, dates and the default cohort.</p>
        </div>
        {canEdit && (
          <Button onClick={openCreate} className="hidden lg:inline-flex shrink-0">
            Create cohort
          </Button>
        )}
      </div>

      {quickError && (
        <Alert tone="error" className="mt-5 mb-0">
          {quickError}
        </Alert>
      )}

      <div aria-busy={isPending} className={`transition-opacity ${isPending ? "opacity-60" : ""}`}>
        {cohorts.length === 0 ? (
          <div className="mt-6 bg-surface-card rounded-xl border border-border-subtle">
            <EmptyState
              icon="calendar_month"
              title="No cohorts yet"
              description="Create a cohort so startups can apply to it."
              action={canEdit ? <Button onClick={openCreate}>Create cohort</Button> : undefined}
            />
          </div>
        ) : (
          <>
            {/* Website: table in a white card (no overflow-hidden, so the row menu is never clipped). */}
            <section aria-label="Cohorts list" className="hidden lg:block mt-6 bg-surface-card rounded-xl border border-border-subtle shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface">
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption rounded-tl-xl">Cohort</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Dates</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Seats</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Applications</th>
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Status</th>
                    <th scope="col" className={`px-4 py-3 text-label-sm text-text-caption text-right rounded-tr-xl ${canEdit ? "" : "sr-only"}`}>
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {cohorts.map((c) => (
                    <tr key={c.id} className="animate-up">
                      <td className="px-4 py-4">
                        <CohortName cohort={c} />
                      </td>
                      <td className="px-4 py-4 text-body-md text-on-surface-variant tabular-nums">{windowText(c.startDate, c.endDate)}</td>
                      <td className="px-4 py-4 text-body-md text-on-surface tabular-nums">{c.seats}</td>
                      <td className="px-4 py-4 text-body-md text-on-surface tabular-nums">{c.applications}</td>
                      <td className="px-4 py-4">
                        <StatusBadge kind="cohort" status={c.status} />
                      </td>
                      <td className="px-4 py-4 text-right">
                        {canEdit && <RowMenu label={`Actions for ${c.name}`} items={menuItems(c)} disabled={isPending} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Mobile: stacked cards. */}
            <section aria-label="Cohorts list" className="lg:hidden mt-5 flex flex-col gap-3">
              {cohorts.map((c) => (
                <article key={c.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2 animate-up">
                  <div className="flex items-start justify-between gap-2">
                    <CohortName cohort={c} />
                    {canEdit && (
                      <div className="-mr-2 -mt-2">
                        <RowMenu label={`Actions for ${c.name}`} items={menuItems(c)} disabled={isPending} />
                      </div>
                    )}
                  </div>
                  <p className="text-body-sm text-on-surface-variant tabular-nums">{windowText(c.startDate, c.endDate)}</p>
                  <p className="text-body-sm text-on-surface-variant tabular-nums">
                    {c.seats} {c.seats === 1 ? "seat" : "seats"} · {c.applications} {c.applications === 1 ? "application" : "applications"}
                  </p>
                  <div>
                    <StatusBadge kind="cohort" status={c.status} />
                  </div>
                </article>
              ))}
            </section>
          </>
        )}
      </div>

      {/* Mobile: main action fixed above the footer tabs, plus room so it never covers the last card. */}
      {canEdit && (
        <>
          <div aria-hidden="true" className="h-16 lg:hidden" />
          <div className="lg:hidden fixed bottom-16 inset-x-0 z-20 bg-surface-card border-t border-border-subtle px-4 py-2">
            <Button onClick={openCreate} className="w-full">
              Create cohort
            </Button>
          </div>
        </>
      )}

      {/* Pop-ups. */}
      <CohortFormModal open={form !== null} onClose={() => setForm(null)} editing={editing} otherNames={otherNames} />
      <DisableCohortModal cohort={disabling} onClose={() => setDisabling(null)} />
    </div>
  );
}

/** Cohort name + navy "Default" tag (at most one cohort has it). */
function CohortName({ cohort }: { cohort: Cohort }) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-label-md text-text-heading">{cohort.name}</span>
      {cohort.isDefault && <Badge tone="navy">Default</Badge>}
    </div>
  );
}
