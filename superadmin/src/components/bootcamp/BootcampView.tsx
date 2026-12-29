"use client";

/**
 * Boot Camp list (Screen 19; prototype `boot-camp.html`).
 *
 * Layout: title + "Create session" (top right on website; fixed bar above the footer tabs on phones),
 * green result banner after a create, then the sessions: table on website
 * (Session · When · Registered · Status · Action), one card per session on phones.
 * Action opens the attendance page: "Attendance" once the session has happened, otherwise "View".
 *
 * Read-only roles never reach this page today (Boot Camp is Super Admin only), but the create
 * buttons still follow `canEdit` so the screen stays right if access changes.
 */
import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { adminRoutes } from "@/lib/routes";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CreateSessionModal } from "./CreateSessionModal";
import { formatWhen, type BootcampStatus } from "./rules";

/** One list row, prepared by the server page. */
export interface BootcampRow {
  id: string;
  topic: string;
  startsAt: number;
  registeredCount: number;
  status: BootcampStatus;
}

const OUTLINE_LINK =
  "inline-flex items-center justify-center rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md whitespace-nowrap";

export function BootcampView({ rows, canEdit, today }: { rows: BootcampRow[]; canEdit: boolean; today: string }) {
  const [open, setOpen] = useState(false);
  // Banner text after a successful create (null = hidden).
  const [made, setMade] = useState<string | null>(null);

  /** The server saved the session: close the pop-up and say what happened. */
  function handleCreated(published: boolean) {
    setOpen(false);
    setMade(published ? "Session created and published to onboarded startups." : "Session saved as a draft. Startups cannot see it yet.");
  }

  return (
    <div className="max-w-5xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Boot Camp</h1>
          <p className="text-body-sm lg:text-body-md text-on-surface-variant mt-1">
            Create sessions, publish them to onboarded startups and mark attendance.
          </p>
        </div>
        {canEdit && (
          // Website only (phones use the fixed bar below); the wrapper hides it because Button sets its own display.
          <div className="hidden lg:block shrink-0">
            <Button className="whitespace-nowrap" onClick={() => setOpen(true)}>
              Create session
            </Button>
          </div>
        )}
      </div>

      {made && (
        <Alert tone="success" className="mt-5">
          {made}
        </Alert>
      )}

      {rows.length === 0 ? (
        <div className="mt-5 bg-surface-card rounded-xl border border-border-subtle">
          <EmptyState icon="event" title="No sessions yet." description="Create a session to publish it to onboarded startups." />
        </div>
      ) : (
        <>
          {/* Website: table. */}
          <section aria-label="Boot Camp sessions" className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle bg-surface">
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Session</th>
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">When</th>
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Registered</th>
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Status</th>
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {rows.map((row) => (
                  <tr key={row.id} className="animate-up">
                    <td className="px-4 py-4 text-label-md text-text-heading">{row.topic}</td>
                    <td className="px-4 py-4 text-body-sm text-on-surface-variant tabular-nums">{formatWhen(row.startsAt)}</td>
                    <td className="px-4 py-4 text-body-sm text-on-surface-variant tabular-nums">{row.registeredCount}</td>
                    <td className="px-4 py-4">
                      <StatusBadge kind="bootcamp" status={row.status} />
                    </td>
                    <td className="px-4 py-4 text-right">
                      <ActionLink row={row} className={`${OUTLINE_LINK} h-10 px-4`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Phones: one card per session. */}
          <section aria-label="Boot Camp sessions" className="lg:hidden mt-4 flex flex-col gap-3">
            {rows.map((row) => (
              <article key={row.id} className="animate-up bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-1 min-w-0">
                    <h2 className="text-title text-text-heading">{row.topic}</h2>
                    <p className="text-body-sm text-on-surface-variant tabular-nums">
                      {formatWhen(row.startsAt)} · {row.registeredCount} registered
                    </p>
                  </div>
                  <StatusBadge kind="bootcamp" status={row.status} className="shrink-0" />
                </div>
                <ActionLink row={row} className={`${OUTLINE_LINK} w-full h-11`} />
              </article>
            ))}
          </section>
        </>
      )}

      {canEdit && (
        <>
          {/* Phones: room under the list for the fixed bar, then the bar itself above the footer tabs. */}
          <div aria-hidden="true" className="lg:hidden h-16" />
          <div className="lg:hidden fixed bottom-16 inset-x-0 z-20 bg-surface-card border-t border-border-subtle px-4 py-2">
            <Button className="w-full" onClick={() => setOpen(true)}>
              Create session
            </Button>
          </div>
          <CreateSessionModal open={open} onClose={() => setOpen(false)} onCreated={handleCreated} today={today} />
        </>
      )}
    </div>
  );
}

/** "Attendance" once the session has started, otherwise "View" (both open the attendance page). */
function ActionLink({ row, className }: { row: BootcampRow; className: string }) {
  const label = row.status === "completed" ? "Attendance" : "View";
  return (
    <Link href={adminRoutes.bootCampAttendance(row.id)} aria-label={`${label}: ${row.topic}`} className={className}>
      {label}
    </Link>
  );
}
