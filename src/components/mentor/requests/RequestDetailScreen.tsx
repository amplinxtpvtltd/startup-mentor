"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { AddToCalendar } from "@/components/mentor/AddToCalendar";
import { MINUTE } from "@/lib/datetime";
import { getStartupDeckUrl } from "@/lib/mentor/api";
import { MENTOR_SUPPORT_EMAIL } from "@/lib/mentor/config";
import { formatClock, formatDateGb, sameDayIst } from "@/lib/mentor/format";
import type { RequestDetail, RequestStatus } from "@/lib/mentor/request";
import { JOIN_EARLY, useSessionClock } from "@/lib/mentor/useSessionClock";
import { mentorRoutes } from "@/lib/portal/routes";
import { useMentorSession } from "@/lib/portal/session-context";
import { safeHttpsUrl, safeStorageUrl } from "@/lib/safeUrl";

const TZ = "Asia/Kolkata";

/** "Tue, 8 Dec, 10:30 AM IST" */
const formatWhenFull = (ms: number) =>
  `${new Date(ms).toLocaleDateString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" })}, ${formatClock(ms)} IST`;

/** "1.8 MB" or "240 KB" */
const fileSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Badge text and colours for each status. */
const BADGE: Record<RequestStatus, [string, string]> = {
  new: ["New", "bg-primary-container text-on-primary"],
  active: ["Active", "bg-success-container text-status-success"],
  ended: ["Ended", "bg-surface-container-high text-on-surface-variant"],
  withdrawn: ["Withdrawn", "bg-surface-container-high text-on-surface-variant"],
};

/**
 * One assigned startup (Mentor PRD M-18): the "Assigned by AmpliNxt" card (goal, focus areas, next
 * session with Join / Add to calendar), the past sessions, and the startup's read-only one-page profile.
 * Founders show name and role only; contact details are never shown (PRD §3.1).
 */
export function RequestDetailScreen({ detail }: { detail: RequestDetail }) {
  const { assignment: a, startup: s, profile: p, status } = detail;
  const { showToast } = useToast();
  const now = useSessionClock(detail.now, detail.sessions); // Join turns on by itself 15 minutes before the start
  const readOnly = useMentorSession().access === "ended"; // no new notes after the association has ended

  // The sessions come from the server with their notes state ("Notes added" / "Notes needed").
  const sessions = detail.sessions;
  const next = sessions.filter((x) => x.start + x.minutes * MINUTE > now && !x.cancelled).sort((x, y) => x.start - y.start)[0];
  const past = sessions.filter((x) => x.start + x.minutes * MINUTE <= now).sort((x, y) => y.start - x.start);
  const [badgeText, badgeClass] = BADGE[status];
  const closed = status === "ended" || status === "withdrawn";

  /**
   * Opens the pitch deck in a new tab through a signed link that works for 5 minutes.
   * The tab is opened in the click itself, because browsers block one that opens after waiting for the server.
   */
  async function viewDeck() {
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null; // the file cannot reach back into this page
    try {
      const url = safeStorageUrl(await getStartupDeckUrl(a.id));
      if (!url || !tab) throw new Error("No safe deck link or tab");
      tab.location.replace(url);
    } catch {
      tab?.close();
      showToast("We could not open the pitch deck. Please try again.", "error");
    }
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-5 lg:pt-6 pb-24 md:pb-12">
      {/* Back to the list, on the tab the mentor came from */}
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-label-md min-w-0">
        <Link href={`${mentorRoutes.requests}?tab=${status === "withdrawn" ? "ended" : status}`} className="inline-flex items-center gap-1 text-secondary hover:text-primary">
          <Icon name="arrow_back" size={18} />
          <span>Startup requests</span>
        </Link>
        <span className="text-outline-variant" aria-hidden="true">/</span>
        <span className="text-text-heading truncate" aria-current="page">{s.name}</span>
      </nav>

      {status === "withdrawn" && (
        <div role="status" className="mb-5 p-4 rounded-xl bg-surface-container-high/70 flex items-start gap-3">
          <span className="w-9 h-9 rounded-lg bg-white text-text-caption flex items-center justify-center shrink-0">
            <Icon name="info" size={20} />
          </span>
          <div>
            <p className="text-label-md text-text-heading">{`${s.name} withdrew this request on ${formatDateGb(detail.withdrawnAt ?? now)}.`}</p>
            <p className="text-body-md text-on-surface-variant mt-0.5">AmpliNxt has ended this assignment. No action is needed from you.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left column: past sessions, then the one-page profile */}
        <div className="lg:col-span-8 flex flex-col gap-5 min-w-0">
          {past.length > 0 && status !== "withdrawn" && (
            <section className="bg-surface-card rounded-xl shadow-sm p-5 sm:p-6" aria-labelledby="past-title">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 id="past-title" className="text-headline-sm text-text-heading">Past sessions</h2>
                <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-primary-container text-label-sm">{`${past.length} ${past.length === 1 ? "session" : "sessions"}`}</span>
              </div>
              <ul className="divide-y divide-border-subtle">
                {past.map((x) => {
                  const addNotes = !x.notes;
                  const pill: [string, string] = x.cancelled ? ["Cancelled", "bg-surface-container-low text-text-caption"] : x.notes ? ["Notes added", "bg-success-container text-status-success"] : readOnly ? ["No notes", "bg-surface-container-low text-text-caption"] : ["Notes needed", "bg-warning-container text-status-warning"];
                  return (
                    <li key={x.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-label-md text-text-heading">{x.topic}</p>
                        <p className="text-body-sm text-text-caption mt-0.5">{`${formatWhenFull(x.start)} · ${x.minutes} min`}</p>
                        {x.cancelled && <p className="text-body-sm text-on-surface-variant mt-0.5">{x.cancelled.reason}</p>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2.5 py-0.5 rounded-full text-label-sm whitespace-nowrap ${pill[1]}`}>{pill[0]}</span>
                        {!x.cancelled && !(readOnly && addNotes) && (
                          <Link
                            href={mentorRoutes.sessionNotes(x.id)}
                            aria-label={`${addNotes ? "Add notes" : "View notes"} for ${x.topic}`}
                            className={`h-9 px-3.5 rounded-lg text-label-md inline-flex items-center gap-1.5 whitespace-nowrap ${addNotes ? "bg-primary-container text-on-primary shadow-sm hover:bg-primary-hover" : "bg-surface-container-low text-primary-container hover:bg-surface-container-high"}`}
                          >
                            <Icon name={addNotes ? "edit_note" : "description"} size={18} />
                            <span>{addNotes ? "Add notes" : "View notes"}</span>
                          </Link>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* One-page startup profile (read-only) */}
          <article className="bg-surface-card rounded-xl shadow-sm overflow-hidden" aria-labelledby="startup-name">
            <div className="h-1 bg-linear-to-r from-gradient-start to-gradient-end" aria-hidden="true" />
            <div className="p-5 sm:p-6">
              <header className="flex items-start gap-4 pb-5 border-b border-border-subtle">
                <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-primary-container text-on-primary text-headline-sm flex items-center justify-center shrink-0" aria-hidden="true">{s.initials}</span>
                <div className="min-w-0">
                  <h1 id="startup-name" className="text-headline-md text-text-heading">{s.name}</h1>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="inline-flex items-center gap-0.5 text-body-sm text-text-caption mr-1">
                      <Icon name="location_on" size={16} />
                      <span>{s.city}</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant text-label-sm">{s.category}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary-container text-label-sm">{s.stage}</span>
                  </div>
                </div>
              </header>
              <dl className="divide-y divide-border-subtle">
                {[
                  ["report", "Problem", p.problem],
                  ["lightbulb", "Solution", p.solution],
                  ["groups", "Customers", p.customers],
                  ["trending_up", "Traction", p.traction],
                ]
                  .filter(([, , text]) => text) // a part the startup has not filled in is left out
                  .map(([icon, label, text]) => (
                  <div key={label} className="py-4 grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-1 sm:gap-4">
                    <dt className="flex items-center gap-2 text-label-md text-text-heading">
                      <Icon name={icon ?? ""} size={20} className="text-secondary" />
                      <span>{label}</span>
                    </dt>
                    <dd className="text-body-md text-on-surface-variant">{text}</dd>
                  </div>
                ))}
              </dl>
              {/* Founders: name and role only (no contact details, PRD §3.1) */}
              {p.founders.length > 0 && (
              <section className="pt-5" aria-labelledby="founders-title">
                <h2 id="founders-title" className="text-label-sm uppercase tracking-wider text-text-caption mb-3">Founders</h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {p.founders.map((f) => (
                    <li key={f.name} className="p-3 rounded-lg bg-surface-container-low flex items-center gap-3">
                      <span className="w-10 h-10 rounded-full bg-white text-primary-container text-label-md flex items-center justify-center shrink-0 shadow-sm">
                        {f.name.split(/\s+/).map((w) => w.charAt(0)).join("").slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="text-label-md text-text-heading truncate">{f.name}</p>
                        <p className="text-body-sm text-text-caption truncate">{f.role}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
              )}
              <section className="pt-5" aria-labelledby="deck-title">
                <h2 id="deck-title" className="text-label-sm uppercase tracking-wider text-text-caption mb-3">Pitch deck</h2>
                {!p.deck ? (
                  <p className="p-4 rounded-lg bg-surface-container-low text-body-md text-on-surface-variant">{closed ? "The pitch deck is closed because this mentorship has ended." : "The startup has not uploaded a pitch deck."}</p>
                ) : (
                <div className="p-4 rounded-lg bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-11 h-11 rounded-lg bg-white text-status-error shadow-sm flex items-center justify-center shrink-0">
                      <Icon name="picture_as_pdf" size={24} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-label-md text-text-heading truncate">{p.deck.file}</p>
                      <p className="text-body-sm text-text-caption">{`${fileSize(p.deck.size)} · Updated ${formatDateGb(p.deck.updatedAt)}`}</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => void viewDeck()} className="h-10 px-4 rounded-lg bg-white text-primary-container text-label-md shadow-sm inline-flex items-center justify-center gap-1.5 hover:bg-surface-container-high">
                    <Icon name="visibility" size={18} />
                    <span>View pitch deck</span>
                  </button>
                </div>
                )}
              </section>
            </div>
          </article>
        </div>

        {/* "Assigned by AmpliNxt" card: sticky on desktop, first on phones */}
        <aside className="order-first lg:order-none lg:col-span-4 lg:sticky lg:top-20 bg-surface-card rounded-xl shadow-sm p-5 sm:p-6" aria-labelledby="request-title">
          <div className="flex items-start justify-between gap-3 mb-4">
            <h2 id="request-title" className="text-headline-sm text-text-heading">Assigned by AmpliNxt</h2>
            <span className={`px-2.5 py-1 rounded-full text-label-sm shrink-0 ${badgeClass}`}>{badgeText}</span>
          </div>
          <div className="relative p-4 pl-5 rounded-lg bg-surface-container-low overflow-hidden">
            <span className="absolute left-0 inset-y-0 w-1 bg-primary-container" aria-hidden="true" />
            <p className="text-label-sm uppercase tracking-wider text-text-caption">Goal</p>
            <p className="text-title text-primary-container mt-1">{a.goal || "AmpliNxt has not set a goal yet."}</p>
            {a.detail && <p className="text-body-md text-on-surface-variant mt-2">{a.detail}</p>}
          </div>
          {a.focus.length > 0 && (
          <div className="mt-4">
            <p className="text-label-sm uppercase tracking-wider text-text-caption mb-2">Focus areas</p>
            <div className="flex flex-wrap gap-1.5">
              {a.focus.map((f) => (
                <span key={f} className="px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant text-label-sm">{f}</span>
              ))}
            </div>
          </div>
          )}
          <dl className="mt-4 space-y-2 text-body-md">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant flex items-center gap-1.5">
                <Icon name="assignment_ind" size={18} className="text-secondary" />
                <span>{status === "ended" ? "Ended" : "Assigned"}</span>
              </dt>
              <dd className="text-label-md text-text-heading">{formatDateGb(status === "ended" && a.endedAt ? a.endedAt : a.assignedAt)}</dd>
            </div>
          </dl>

          {/* Next session: when, topic, and Join + Add to calendar once AmpliNxt adds the meeting link */}
          {!closed && <NextSession next={next} name={s.name} now={now} />}

          {/* New and active: one way to reach AmpliNxt. Contact details are never shared between mentors and startups. */}
          {!closed && MENTOR_SUPPORT_EMAIL && (
            <div className="mt-5 flex flex-col gap-2">
              <a href={`mailto:${MENTOR_SUPPORT_EMAIL}?subject=${encodeURIComponent(`Question about ${s.name}`)}`} className="h-11 px-4 rounded-lg text-label-md inline-flex items-center justify-center gap-1.5 bg-surface-container-low text-primary-container hover:bg-surface-container-high">
                <Icon name="mail" size={18} />
                <span>Ask AmpliNxt a question</span>
              </a>
            </div>
          )}
          {status === "withdrawn" && (
            <div className="mt-5 flex flex-col gap-2">
              <Link href={mentorRoutes.requests} className="h-11 px-4 rounded-lg text-label-md inline-flex items-center justify-center gap-1.5 bg-surface-container-low text-primary-container hover:bg-surface-container-high">
                <Icon name="arrow_back" size={18} />
                <span>Back to startup requests</span>
              </Link>
            </div>
          )}
          <p className="mt-4 pt-4 border-t border-border-subtle text-body-sm text-text-caption flex items-start gap-1.5">
            <Icon name="lock" size={16} className="shrink-0" />
            <span>AmpliNxt sets up every session and shares updates with you. Contact details are not shared between mentors and startups.</span>
          </p>
        </aside>
      </div>
    </div>
  );
}

/** Next-session block: not scheduled · scheduled but no link yet · with Join (live 15 min before the start) and Add to calendar. */
function NextSession({ next, name, now }: { next: RequestDetail["sessions"][number] | undefined; name: string; now: number }) {
  const link = next ? safeHttpsUrl(next.link) : null;
  const live = next ? now >= next.start - JOIN_EARLY : false;
  const sameDay = next ? sameDayIst(next.start, now) : false;
  return (
    <div className="mt-4 p-4 rounded-lg border border-border-subtle" role="group" aria-label="Next session">
      {!next ? (
        <div>
          <p className="text-label-md text-text-heading">Not scheduled yet</p>
          <p className="text-body-sm text-text-caption mt-0.5">AmpliNxt will set the date and let you know.</p>
        </div>
      ) : (
        <div>
          <p className="text-label-md text-text-heading">{formatWhenFull(next.start)}</p>
          <p className="text-body-sm text-on-surface-variant mt-0.5">{`${next.topic} · ${next.minutes} min`}</p>
          {!next.linkAdded ? (
            <p className="mt-3 text-body-sm text-text-caption flex items-start gap-1.5">
              <Icon name="link_off" size={16} className="shrink-0" />
              <span>AmpliNxt will add the meeting link before the session.</span>
            </p>
          ) : (
            <div className="mt-3 flex items-start gap-2">
              <div className="flex-1 flex flex-col">
                {live && link ? (
                  <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Join session with ${name} (opens in a new tab)`} className="h-10 px-4 rounded-lg bg-primary-container text-on-primary text-label-md shadow-sm inline-flex items-center justify-center gap-1.5 hover:bg-primary-hover">
                    <Icon name="videocam" size={18} />
                    <span>Join</span>
                  </a>
                ) : (
                  <>
                    <button type="button" disabled className="h-10 px-4 rounded-lg bg-surface-container-low text-text-caption text-label-md inline-flex items-center justify-center gap-1.5 cursor-not-allowed">
                      <Icon name="videocam_off" size={18} />
                      <span>Join</span>
                    </button>
                    <span className="mt-1 text-body-sm text-text-caption">{live ? "Opening…" : `Opens ${sameDay ? `at ${formatClock(next.start - JOIN_EARLY)}` : "15 min before start"}`}</span>
                  </>
                )}
              </div>
              <AddToCalendar session={{ title: `Mentoring: ${name} - ${next.topic}`, start: next.start, end: next.start + next.minutes * MINUTE, name }} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
