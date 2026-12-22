"use client";

import { useRef, useState } from "react";
import { useMounted } from "@/lib/useMounted";
import { useMentorSession } from "@/lib/portal/session-context";
import type { MentorProfile, PendingChanges, ProfileData } from "@/lib/mentor/profile";
// PROTOTYPE ONLY – remove before release: the saved profile and waiting requests of the demo mentor live in this browser.
import { demoApplyStored } from "@/demo/mentor/profileDemo";
import { ProfileEditForm } from "./ProfileEditForm";
import { ProfileView } from "./ProfileView";
import { SecurityTab } from "./SecurityTab";

type TabId = "view" | "edit" | "security";
const TABS: Array<{ id: TabId; label: string }> = [
  { id: "view", label: "View" },
  { id: "edit", label: "Edit" },
  { id: "security", label: "Login & security" },
];

/** The demo switches of this page (the prototype's ?demo=). PROTOTYPE ONLY – remove before release. */
export interface ProfileDemoFlags {
  demo?: string;
}

/**
 * Mentor profile (Mentor PRD M-26): the "View" tab (what startups see), the "Edit" tab, and "Login & security".
 * The open tab is kept in the address (?tab=edit), so links and Back work.
 */
export function MentorProfileScreen({ data, initialTab, demo }: { data: ProfileData; initialTab: TabId; demo?: string }) {
  const mounted = useMounted();
  // The demo mentor's saved profile is read in the browser, so the screen draws after the page has loaded.
  if (!mounted) return <div className="px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8 pb-28 md:pb-12" aria-hidden="true" />;
  return <LoadedProfile data={demoApplyStored(data)} initialTab={demo === "errors" ? "edit" : initialTab} demo={demo} />;
}

function LoadedProfile({ data, initialTab, demo }: { data: ProfileData; initialTab: TabId; demo?: string }) {
  const { user } = useMentorSession();
  const [tab, setTab] = useState<TabId>(initialTab);
  const [profile, setProfile] = useState<MentorProfile>(data.profile);
  const [pending, setPending] = useState<PendingChanges>(data.pending);
  const formRef = useRef<HTMLFormElement>(null);
  const tabButtons = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  /** Opens a tab and keeps it in the address (no reload). */
  function showTab(id: TabId, focus = false) {
    setTab(id);
    const params = new URLSearchParams(window.location.search);
    if (id === "view") params.delete("tab");
    else params.set("tab", id);
    const text = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (text ? `?${text}` : ""));
    if (focus) requestAnimationFrame(() => tabButtons.current[id]?.focus());
  }

  /** Arrow keys move between tabs (WAI-ARIA tabs pattern). */
  function tabKeys(event: React.KeyboardEvent, id: TabId) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const index = TABS.findIndex((t) => t.id === id) + (event.key === "ArrowRight" ? 1 : -1);
    showTab(TABS[(index + TABS.length) % TABS.length]!.id, true);
  }

  /** "Edit profile": opens the Edit tab at the top with the name box ready. */
  function goEdit() {
    showTab("edit");
    window.scrollTo(0, 0);
    requestAnimationFrame(() => document.getElementById("f-name")?.focus({ preventScroll: true }));
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8 pb-28 md:pb-12">
      {/* Title + tabs (View · Edit · Login & security) */}
      <div className="mb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-headline-md text-text-heading">Profile</h1>
          <p className="text-body-md text-text-caption mt-1">What startups see about you, and how you sign in.</p>
        </div>
        <div role="tablist" aria-label="Profile" className="no-scrollbar flex items-center gap-1 p-1 rounded-xl bg-surface-container-low overflow-x-auto self-start max-w-full">
          {TABS.map((t) => (
            <button
              key={t.id}
              ref={(element) => {
                tabButtons.current[t.id] = element;
              }}
              type="button"
              role="tab"
              id={`t-${t.id}`}
              aria-controls={`p-${t.id}`}
              aria-selected={tab === t.id}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => showTab(t.id)}
              onKeyDown={(event) => tabKeys(event, t.id)}
              className={`shrink-0 h-10 px-4 rounded-lg text-label-md ${tab === t.id ? "bg-surface-card text-primary-container shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "view" && <ProfileView profile={profile} onEdit={goEdit} />}
      {tab === "edit" && (
        <ProfileEditForm
          profile={profile}
          pending={pending}
          email={data.contact.email}
          phone={data.contact.phone}
          now={data.now}
          showErrorsAtStart={demo === "errors"}
          onSaved={(nextProfile, nextPending) => {
            setProfile(nextProfile);
            setPending(nextPending);
          }}
          onPendingChange={setPending}
          formRef={formRef}
        />
      )}
      {tab === "security" && <SecurityTab email={user.email || data.contact.email} google={demo === "google"} demo={demo} />}
    </div>
  );
}
