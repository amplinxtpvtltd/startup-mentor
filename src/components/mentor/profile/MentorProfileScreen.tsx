"use client";

import { useRef, useState } from "react";
import { useMentorSession } from "@/lib/portal/session-context";
import type { MentorProfile, PendingChanges, ProfileData } from "@/lib/mentor/profile";
import { ProfileEditForm } from "./ProfileEditForm";
import { ProfileView } from "./ProfileView";
import { SecurityTab } from "./SecurityTab";

type TabId = "view" | "edit" | "security";
const TABS: Array<{ id: TabId; label: string }> = [
  { id: "view", label: "View" },
  { id: "edit", label: "Edit" },
  { id: "security", label: "Login & security" },
];

/**
 * Mentor profile (Mentor PRD M-26): the "View" tab (what startups see), the "Edit" tab, and "Login & security".
 * The open tab is kept in the address (?tab=edit), so links and Back work.
 * `data` comes from the server (getMentorProfile); edits update the local copy after a successful save.
 */
export function MentorProfileScreen({ data, initialTab }: { data: ProfileData; initialTab: TabId }) {
  const { user, access } = useMentorSession();
  // After the association has ended the profile can only be read (the database refuses changes too).
  const readOnly = access === "ended";
  const tabs = readOnly ? TABS.filter((t) => t.id !== "edit") : TABS;
  const [tab, setTab] = useState<TabId>(readOnly && initialTab === "edit" ? "view" : initialTab);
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
    const index = tabs.findIndex((t) => t.id === id) + (event.key === "ArrowRight" ? 1 : -1);
    showTab(tabs[(index + tabs.length) % tabs.length]!.id, true);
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
          {tabs.map((t) => (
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

      {tab === "view" && <ProfileView profile={profile} onEdit={readOnly ? undefined : goEdit} />}
      {tab === "edit" && (
        <ProfileEditForm
          profile={profile}
          pending={pending}
          email={data.contact.email}
          phone={data.contact.phone}
          phoneVerified={data.contact.phoneVerified}
          now={data.now}
          onSaved={(nextProfile, nextPending) => {
            setProfile(nextProfile);
            setPending(nextPending);
          }}
          onPendingChange={setPending}
          formRef={formRef}
        />
      )}
      {/* The sign-in method comes from the server (Google account or email + password). */}
      {tab === "security" && <SecurityTab email={user.email || data.contact.email} google={data.contact.signInMethod === "google"} />}
    </div>
  );
}
