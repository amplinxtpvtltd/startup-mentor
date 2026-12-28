"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { startupRoutes } from "@/lib/portal/routes";
import { useStartupSession } from "@/lib/portal/session-context";
import { joinSessionWaitlist, registerForSession, type BootCampData } from "@/lib/startup/bootcamp";
import { replaceUrlHash, useUrlHash } from "@/lib/useUrlHash";
import { AttendanceTab } from "./AttendanceTab";
import { CalendarView } from "./CalendarView";
import { SessionCard } from "./SessionCard";

type TabId = "upcoming" | "attendance";
type ViewId = "list" | "calendar";
const TABS: readonly TabId[] = ["upcoming", "attendance"];

/** How often the clock is refreshed so the Join button opens on time without a reload. */
const CLOCK_TICK_MS = 30_000;

/**
 * Boot Camp (Startup PRD S-12). Opens when the startup is ONBOARDED; before that a closed
 * message points back to the dashboard.
 *
 * Header:  title and, on the Upcoming tab, a List / Calendar switch.
 * Tabs:    Upcoming sessions · My attendance. The address hash (#upcoming / #attendance) opens a tab directly.
 * Upcoming: cards (list) or a month grid (calendar). Register, join the waitlist, join the live session.
 */
export function BootCampScreen({ data }: { data: BootCampData }) {
  const { access } = useStartupSession();
  const { showToast } = useToast();
  const router = useRouter();

  // Current time for the Join rule. Starts from the server's time, then ticks.
  const [now, setNow] = useState(data.preparedAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // Sessions exactly as the server sent them (seats and registration status are decided on the server).
  const upcoming = data.upcoming;

  const hash = useUrlHash();
  const tab: TabId = (TABS as readonly string[]).includes(hash) ? (hash as TabId) : "upcoming";
  const [view, setView] = useState<ViewId>("list");
  const [flashId, setFlashId] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // ---- Not onboarded yet: closed ----
  const open = access === "ONBOARDED";

  async function handleRegister(id: string, title: string) {
    try {
      await registerForSession(id);
      showToast(`Registered for "${title}"`);
      router.refresh(); // load the new status from the server
    } catch {
      showToast("We could not register you. Please try again.", "error");
    }
  }
  async function handleWaitlist(id: string) {
    try {
      await joinSessionWaitlist(id);
      showToast("Added to the waitlist. We will email you if a seat opens.");
      router.refresh(); // load the new status from the server
    } catch {
      showToast("We could not add you to the waitlist. Please try again.", "error");
    }
  }

  /** From the calendar: back to the list and highlight the session's card for a moment. */
  function jumpToSession(id: string) {
    setView("list");
    setFlashId(id);
    // The card exists only after the list is shown, so scroll on the next frame.
    requestAnimationFrame(() => document.getElementById(`session-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    setTimeout(() => setFlashId(null), 1700);
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = TABS[(index + 1) % TABS.length];
    if (!next) return;
    replaceUrlHash(next);
    tabRefs.current[(index + 1) % TABS.length]?.focus();
  }

  const attended = data.past.filter((s) => s.attended).length;

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom, 0px))" }}>
      <div className="max-w-6xl mx-auto flex flex-col gap-5 sm:gap-6">
        {/* 1. Page header: title + List / Calendar switch (only for Upcoming) */}
        <section className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Boot Camp</h1>
            <p className="text-body-md text-text-caption mt-1">Workshops and sessions for onboarded startups.</p>
          </div>
          {open && tab === "upcoming" && (
            <div role="group" aria-label="View" className="inline-flex p-1 bg-surface-container rounded-lg shrink-0">
              {(
                [
                  { id: "list", icon: "format_list_bulleted", label: "List" },
                  { id: "calendar", icon: "calendar_month", label: "Calendar" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={view === item.id}
                  onClick={() => setView(item.id)}
                  className={`h-9 px-2.5 sm:px-3 rounded-md text-label-md flex items-center gap-1.5 transition-colors ${
                    view === item.id ? "bg-surface-card text-primary-container shadow-sm" : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <Icon name={item.icon} size={20} />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden sr-only">{item.label} view</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {!open ? (
          <section className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-6 sm:p-10 text-center flex flex-col items-center">
            <span className="w-12 h-12 rounded-full bg-surface-card text-outline flex items-center justify-center mb-3">
              <Icon name="lock" size={24} />
            </span>
            <h2 className="text-title text-text-heading">Boot Camp opens after onboarding</h2>
            <p className="text-body-md text-text-caption mt-1 max-w-sm">Once AmpliNxt verifies your onboarding documents, you can register for sessions here.</p>
            <Link href={startupRoutes.dashboard} className="mt-4 h-11 px-5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-2">
              Back to dashboard
              <Icon name="arrow_forward" size={18} />
            </Link>
          </section>
        ) : (
          <div className="flex flex-col gap-5 sm:gap-6">
            {/* 2. Tabs (Left / Right arrows move between them) */}
            <div role="tablist" aria-label="Boot Camp sections" className="flex gap-6 border-b border-border-subtle">
              {TABS.map((id, index) => {
                const selected = tab === id;
                return (
                  <button
                    key={id}
                    ref={(element) => {
                      tabRefs.current[index] = element;
                    }}
                    type="button"
                    role="tab"
                    id={`bootcamp-tab-${id}`}
                    aria-selected={selected}
                    aria-controls={`bootcamp-panel-${id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => replaceUrlHash(id)}
                    onKeyDown={(event) => handleTabKey(event, index)}
                    className={`h-11 px-1 text-title flex items-center gap-2 ${
                      selected ? "text-primary-container shadow-[inset_0_-3px_0_var(--color-primary-container)]" : "text-text-caption hover:text-on-surface"
                    }`}
                  >
                    {id === "upcoming" ? (
                      <>
                        <span className="sm:hidden">Upcoming</span>
                        <span className="hidden sm:inline">Upcoming sessions</span>
                        <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-primary-container text-label-sm">{upcoming.length}</span>
                      </>
                    ) : (
                      <>
                        My attendance
                        <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-label-sm">{attended} attended</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {tab === "upcoming" && (
              <section role="tabpanel" id="bootcamp-panel-upcoming" aria-labelledby="bootcamp-tab-upcoming" tabIndex={-1}>
                {view === "list" ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                    {upcoming.map((session) => (
                      <SessionCard
                        key={session.id}
                        session={session}
                        now={now}
                        flash={flashId === session.id}
                        onRegister={() => void handleRegister(session.id, session.title)}
                        onWaitlist={() => void handleWaitlist(session.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <CalendarView sessions={upcoming} now={now} onSelect={jumpToSession} />
                )}
              </section>
            )}
            {tab === "attendance" && (
              <section role="tabpanel" id="bootcamp-panel-attendance" aria-labelledby="bootcamp-tab-attendance" tabIndex={-1}>
                <AttendanceTab past={data.past} upcoming={upcoming} />
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
