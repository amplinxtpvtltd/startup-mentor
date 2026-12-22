"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { startupRoutes } from "@/lib/portal/routes";
import { useStartupSession } from "@/lib/portal/session-context";
import { withdrawSessionRequest, type MentoringData, type SessionFeedback, type SessionRequest } from "@/lib/startup/mentoring";
import { useStoredValue } from "@/lib/useStoredValue";
import { replaceUrlHash, useUrlHash } from "@/lib/useUrlHash";
// PROTOTYPE ONLY – remove before release: the demo keeps requests and ratings in this browser.
import { FEEDBACK_KEY, NO_FEEDBACK, REQUESTS_KEY } from "@/demo/startup/sessionsDemo";
import { PastTab } from "./PastTab";
import { RequestSessionDialog } from "./RequestSessionDialog";
import { RequestsTab } from "./RequestsTab";
import { UpcomingList } from "./UpcomingList";

type TabId = "upcoming" | "past" | "requests";
const TABS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "requests", label: "Requests" },
];

/** How often the clock is refreshed so Join opens on time without a reload. */
const CLOCK_TICK_MS = 30_000;

/**
 * Mentoring sessions (Startup PRD S-15). Opens when the startup is ONBOARDED. Three tabs:
 * Upcoming, Past (with notes and rating) and Requests (waiting for AmpliNxt). The address hash
 * (#upcoming / #past / #requests) opens one directly; without it "Past" opens (screen 26), or
 * "Requests" when the person came from a mentor's "Request session" button.
 *
 * `requestMentorId` comes from `?request=<mentor id>`: the "Request a mentoring session" pop-up opens
 * for that mentor straight away.
 */
export function MentoringSessionsScreen({ data, requestMentorId }: { data: MentoringData; requestMentorId: string | null }) {
  const { access } = useStartupSession();
  const { showToast } = useToast();

  // Requests and ratings: the server's, or (demo) what this browser saved. PROTOTYPE ONLY – remove before release.
  const savedRequests = useStoredValue<SessionRequest[] | null>(REQUESTS_KEY, null);
  const savedFeedback = useStoredValue<Record<string, SessionFeedback>>(FEEDBACK_KEY, NO_FEEDBACK);
  const requests = savedRequests ?? data.requests;
  const feedback = { ...data.feedback, ...savedFeedback };

  const [now, setNow] = useState(data.preparedAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const hash = useUrlHash();
  const defaultTab: TabId = requestMentorId ? "requests" : "past";
  const tab: TabId = TABS.some((t) => t.id === hash) ? (hash as TabId) : defaultTab;
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // The pop-up: open for the mentor in the address; null = closed.
  const [dialogMentorId, setDialogMentorId] = useState<string | null>(requestMentorId);
  const dialogMentor = data.mentors.find((m) => m.id === dialogMentorId) ?? null;

  const open = access === "ONBOARDED";
  const counts: Record<TabId, number> = {
    upcoming: data.upcoming.length,
    past: data.past.length,
    requests: requests.filter((r) => r.status !== "rejected").length,
  };

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const nextIndex = (index + step + TABS.length) % TABS.length;
    const next = TABS[nextIndex];
    if (!next) return;
    replaceUrlHash(next.id);
    tabRefs.current[nextIndex]?.focus();
  }

  async function handleWithdraw(id: string) {
    await withdrawSessionRequest(id);
    showToast("Session request withdrawn");
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom, 0px))" }}>
      <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-label-md">
          <Link href={`${startupRoutes.mentors}#my`} className="text-text-caption hover:text-primary-container flex items-center gap-1">
            <Icon name="arrow_back" size={18} />
            Mentors
          </Link>
          <span className="text-text-caption" aria-hidden="true">
            /
          </span>
          <span className="text-text-heading" aria-current="page">
            Mentoring sessions
          </span>
        </nav>

        <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Mentoring sessions</h1>
            <p className="text-body-md text-text-caption mt-1">Sessions, notes and feedback with your mentors.</p>
          </div>
          {/* Goes to Find a mentor: the startup picks the mentor there (the pop-up opens from a mentor card or profile). */}
          {open && (
            <Link href={startupRoutes.mentors} className="h-11 px-5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-sm self-start sm:self-auto">
              <Icon name="add" size={18} />
              Request session
            </Link>
          )}
        </section>

        {!open ? (
          <section className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-6 sm:p-10 text-center flex flex-col items-center">
            <span className="w-12 h-12 rounded-full bg-surface-card text-outline flex items-center justify-center mb-3">
              <Icon name="lock" size={24} />
            </span>
            <h2 className="text-title text-text-heading">Mentoring opens after onboarding</h2>
            <Link href={startupRoutes.dashboard} className="mt-4 h-11 px-5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-2">
              Back to dashboard
            </Link>
          </section>
        ) : (
          <div className="flex flex-col gap-5">
            <div role="tablist" aria-label="Session lists" className="flex gap-1 p-1 rounded-xl bg-surface-container-low w-full sm:w-auto sm:self-start">
              {TABS.map((item, index) => {
                const selected = tab === item.id;
                return (
                  <button
                    key={item.id}
                    ref={(element) => {
                      tabRefs.current[index] = element;
                    }}
                    type="button"
                    role="tab"
                    id={`sessions-tab-${item.id}`}
                    aria-selected={selected}
                    aria-controls={`sessions-panel-${item.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => replaceUrlHash(item.id, { dropQuery: true })}
                    onKeyDown={(event) => handleKey(event, index)}
                    className={`flex-1 sm:flex-none h-10 px-4 rounded-lg text-label-md flex items-center justify-center gap-1.5 ${
                      selected ? "bg-white text-primary-container shadow-[0_1px_2px_rgba(0,0,0,0.06)]" : "text-on-surface-variant"
                    }`}
                  >
                    {item.label} <span className="px-1.5 rounded-full bg-surface-container-high text-primary-container text-label-sm">{counts[item.id]}</span>
                  </button>
                );
              })}
            </div>

            <section role="tabpanel" id={`sessions-panel-${tab}`} aria-labelledby={`sessions-tab-${tab}`} tabIndex={-1}>
              {tab === "upcoming" && <UpcomingList sessions={data.upcoming} mentors={data.mentors} now={now} />}
              {tab === "past" && <PastTab sessions={data.past} mentors={data.mentors} feedback={feedback} />}
              {tab === "requests" && <RequestsTab requests={requests} mentors={data.mentors} onWithdraw={handleWithdraw} />}
            </section>
          </div>
        )}
      </div>

      {open && (
        <RequestSessionDialog
          mentor={dialogMentor}
          onClose={() => setDialogMentorId(null)}
          onSent={() => {
            setDialogMentorId(null);
            replaceUrlHash("requests", { dropQuery: true }); // also drops ?request= from the address
            showToast("Request sent to AmpliNxt for review");
          }}
        />
      )}
    </div>
  );
}
