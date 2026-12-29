"use client";

/**
 * Boot Camp attendance (Screen 20; prototype `boot-camp-attendance.html`).
 *
 * Layout: "Back to Boot Camp" (website; phones use the header back arrow) · topic + status badge ·
 * "<when> · N registered" · "Registered startups" (table on website: Startup (founder) · Registered ·
 * Attended; tappable cards on phones) · "Save attendance" (right on website, fixed at the bottom on phones).
 *
 * Rules: ticks can be changed only once the session has started (Completed) and someone registered.
 * Before that the boxes are off and one line says why. Saving keeps the page open so a tick can be
 * corrected, and says "Attendance saved. N of M attended."
 * Added (not in the prototype): a draft shows "Publish to onboarded startups", because the prototype's
 * line "Publish it so startups can register." had no way to do it.
 */
import Link from "next/link";
import { useState, useTransition } from "react";
import { publishBootcampSessionAction, saveBootcampAttendanceAction } from "@/app/(panel)/boot-camp/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { adminRoutes } from "@/lib/routes";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { daysAgoLabel, formatWhen, type BootcampStatus } from "./rules";

/** One registered startup, prepared by the server page. */
export interface AttendanceRow {
  startupId: string;
  startupName: string;
  founderName: string;
  /** IST calendar days since registering (0 = today). */
  daysAgo: number;
  attended: boolean;
}

export function AttendanceView({
  sessionId,
  topic,
  startsAt,
  status,
  rows,
  canEdit,
}: {
  sessionId: string;
  topic: string;
  startsAt: number;
  status: BootcampStatus;
  rows: AttendanceRow[];
  canEdit: boolean;
}) {
  // Current ticks by startup id (website table and phone cards share this state, so they stay in step).
  const [ticks, setTicks] = useState<Record<string, boolean>>(() => Object.fromEntries(rows.map((r) => [r.startupId, r.attended])));
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [publishing, startPublish] = useTransition();

  // Attendance can be marked only after the start time, when someone registered, by an editor.
  const canMark = canEdit && status === "completed" && rows.length > 0;
  const lockedText =
    rows.length > 0 && status !== "completed"
      ? status === "draft"
        ? "This session is a draft. Publish it so startups can register."
        : "Attendance can be marked once the session starts."
      : null;

  /** Changes one tick and hides the old "saved" banner (the screen no longer matches it). */
  function toggle(startupId: string, value: boolean) {
    setTicks((current) => ({ ...current, [startupId]: value }));
    setSaved(null);
  }

  /** Sends the full list of ticks to the server. */
  function save() {
    setError(null);
    const list = rows.map((r) => ({ startupId: r.startupId, attended: ticks[r.startupId] === true }));
    startSave(async () => {
      const result = await saveBootcampAttendanceAction(sessionId, list);
      if (result.ok) setSaved(`Attendance saved. ${result.data.attended} of ${result.data.total} attended.`);
      else setError(result.message);
    });
  }

  /** Publishes the draft (the server notifies onboarded startups). */
  function publish() {
    setError(null);
    startPublish(async () => {
      const result = await publishBootcampSessionAction(sessionId);
      if (result.ok) setSaved("Session published to onboarded startups.");
      else setError(result.message);
    });
  }

  return (
    <div className="max-w-4xl">
      <Link href={adminRoutes.bootCamp} className="hidden lg:inline-flex items-center gap-1 text-label-md text-link hover:underline mb-4">
        <Icon name="arrow_back" size={18} />
        Back to Boot Camp
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 lg:gap-3">
            <h1 className="text-headline-sm lg:text-headline-md text-text-heading">{topic}</h1>
            <StatusBadge kind="bootcamp" status={status} />
          </div>
          <p className="text-body-sm lg:text-body-md text-on-surface-variant mt-1 tabular-nums">
            {formatWhen(startsAt)} · {rows.length} registered
          </p>
        </div>
        {canEdit && status === "draft" && (
          <Button variant="secondary" icon="campaign" loading={publishing} onClick={publish} className="shrink-0">
            Publish to onboarded startups
          </Button>
        )}
      </div>

      {saved && (
        <Alert tone="success" className="mt-5 mb-0">
          {saved}
        </Alert>
      )}
      {error && (
        <Alert tone="error" className="mt-5 mb-0">
          {error}
        </Alert>
      )}
      {lockedText && <p className="mt-5 text-body-sm text-on-surface-variant">{lockedText}</p>}

      <section aria-labelledby="reg-h" className="mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-border-subtle">
          <h2 id="reg-h" className="text-title text-text-heading">
            Registered startups
          </h2>
        </div>

        {rows.length === 0 ? (
          <p className="px-5 py-8 text-center text-body-md text-on-surface-variant">No startups have registered yet.</p>
        ) : (
          <>
            {/* Website: table. */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface">
                    <th scope="col" className="px-5 py-3 text-label-sm text-text-caption">Startup</th>
                    <th scope="col" className="px-5 py-3 text-label-sm text-text-caption">Registered</th>
                    <th scope="col" className="px-5 py-3 text-label-sm text-text-caption text-right">Attended</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {rows.map((r) => (
                    <tr key={r.startupId} className="animate-up">
                      <td className="px-5 py-4 text-label-md text-text-heading">
                        {r.startupName} ({r.founderName})
                      </td>
                      <td className="px-5 py-4 text-body-sm text-on-surface-variant tabular-nums">{daysAgoLabel(r.daysAgo)}</td>
                      <td className="px-5 py-4 text-right">
                        <Tick
                          checked={ticks[r.startupId] === true}
                          disabled={!canMark}
                          label={`${r.startupName} (${r.founderName}) attended`}
                          onChange={(value) => toggle(r.startupId, value)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phones: the whole card is the label, so tapping anywhere ticks the box. */}
            <div className="lg:hidden flex flex-col gap-3 p-4">
              {rows.map((r) => (
                <label
                  key={r.startupId}
                  className={`animate-up bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex items-center justify-between gap-4 ${canMark ? "cursor-pointer" : ""}`}
                >
                  <span className="flex flex-col gap-1 min-w-0">
                    <span className="text-label-md text-text-heading">
                      {r.startupName} ({r.founderName})
                    </span>
                    <span className="text-body-sm text-on-surface-variant tabular-nums">{daysAgoLabel(r.daysAgo)}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className="text-label-sm text-on-surface-variant">Attended</span>
                    <Tick checked={ticks[r.startupId] === true} disabled={!canMark} onChange={(value) => toggle(r.startupId, value)} />
                  </span>
                </label>
              ))}
            </div>
          </>
        )}
      </section>

      {canMark && (
        <>
          {/* Phones: room for the fixed Save bar (detail pages have no footer tabs). */}
          <div aria-hidden="true" className="lg:hidden h-20" />
          <div className="fixed lg:static bottom-0 inset-x-0 z-30 bg-surface-card lg:bg-transparent border-t lg:border-0 border-border-subtle p-4 lg:p-0 lg:mt-5 shadow-[0_-4px_12px_rgba(26,28,32,0.08)] lg:shadow-none flex lg:justify-end">
            <Button loading={saving} onClick={save} className="w-full lg:w-auto whitespace-nowrap">
              Save attendance
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/** One "Attended" tick-box. `label` is given on the website table; on phones the card is the label. */
function Tick({ checked, disabled, label, onChange }: { checked: boolean; disabled: boolean; label?: string; onChange: (value: boolean) => void }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      aria-label={label}
      onChange={(e) => onChange(e.target.checked)}
      className={`w-5 h-5 rounded border-outline accent-primary-container ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
    />
  );
}
