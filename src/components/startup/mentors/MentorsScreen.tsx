"use client";

import Link from "next/link";
import { useRef, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import { useStartupSession } from "@/lib/portal/session-context";
import type { MentorsData } from "@/lib/startup/mentors";
import { replaceUrlHash, useUrlHash } from "@/lib/useUrlHash";
import { useMentorConnections } from "@/demo/startup/useMentorConnections"; // PROTOTYPE ONLY – remove before release
import { FindMentors } from "./FindMentors";
import { MyMentors } from "./MyMentors";

type TabId = "find" | "my";
const TABS: readonly TabId[] = ["find", "my"];

/**
 * Mentors (Startup PRD S-13). Opens when the startup is ONBOARDED; before that a closed message
 * points back to the dashboard. Two tabs: "Find a mentor" and "My mentors" (the address hash
 * #find / #my opens one directly). Left / Right arrows move between the tabs.
 */
export function MentorsScreen({ data }: { data: MentorsData }) {
  const { access } = useStartupSession();
  const connections = useMentorConnections(data.connections); // PROTOTYPE ONLY – remove before release (production: data.connections)
  const hash = useUrlHash();
  const tab: TabId = (TABS as readonly string[]).includes(hash) ? (hash as TabId) : "find";
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const connectedCount = data.mentors.filter((m) => connections[m.id]?.status === "accepted").length;

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIndex = (index + 1) % TABS.length;
    const next = TABS[nextIndex];
    if (!next) return;
    replaceUrlHash(next);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom, 0px))" }}>
      <div className="max-w-7xl mx-auto flex flex-col gap-5 sm:gap-6">
        <section>
          <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Mentors</h1>
          <p className="text-body-md text-text-caption mt-1">Find a mentor and request a session.</p>
        </section>

        {access !== "ONBOARDED" ? (
          <section className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-6 sm:p-10 text-center flex flex-col items-center">
            <span className="w-12 h-12 rounded-full bg-surface-card text-outline flex items-center justify-center mb-3">
              <Icon name="lock" size={24} />
            </span>
            <h2 className="text-title text-text-heading">Mentors open after onboarding</h2>
            <p className="text-body-md text-text-caption mt-1 max-w-sm">Once AmpliNxt verifies your onboarding documents, you can find mentors and request sessions here.</p>
            <Link href={startupRoutes.dashboard} className="mt-4 h-11 px-5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-2">
              Back to dashboard
              <Icon name="arrow_forward" size={18} />
            </Link>
          </section>
        ) : (
          <div className="flex flex-col gap-5 sm:gap-6">
            {/* Tabs (pill style; the open one is a white pill) */}
            <div role="tablist" aria-label="Mentors sections" className="flex gap-1 p-1 rounded-xl bg-surface-container-low w-full sm:w-auto sm:self-start">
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
                    id={`mentors-tab-${id}`}
                    aria-selected={selected}
                    aria-controls={`mentors-panel-${id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => replaceUrlHash(id)}
                    onKeyDown={(event) => handleKey(event, index)}
                    className={`flex-1 sm:flex-none h-10 px-4 rounded-lg text-label-md flex items-center justify-center gap-2 ${
                      selected ? "bg-white text-primary-container shadow-[0_1px_2px_rgba(0,0,0,0.06)]" : "text-on-surface-variant"
                    }`}
                  >
                    <Icon name={id === "find" ? "search" : "group"} size={18} />
                    {id === "find" ? "Find a mentor" : "My mentors"}
                    {id === "my" && <span className="px-1.5 py-0.5 rounded-full bg-surface-container-high text-primary-container text-label-sm">{connectedCount}</span>}
                  </button>
                );
              })}
            </div>

            {tab === "find" ? (
              <section role="tabpanel" id="mentors-panel-find" aria-labelledby="mentors-tab-find" tabIndex={-1}>
                <FindMentors mentors={data.mentors} expertise={data.expertise} domains={data.domains} connections={connections} />
              </section>
            ) : (
              <section role="tabpanel" id="mentors-panel-my" aria-labelledby="mentors-tab-my" tabIndex={-1}>
                <MyMentors mentors={data.mentors} connections={connections} />
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
