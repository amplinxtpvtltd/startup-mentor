"use client";

import Link from "next/link";
import { useState } from "react";
import { MovingList } from "@/components/motion/MovingList";
import { Icon } from "@/components/ui/Icon";
import { MentorEmpty } from "@/components/mentor/MentorEmpty";
import { DAY } from "@/lib/datetime";
import { formatDateGb } from "@/lib/mentor/format";
import type { Assignment, AssignmentStatus, MentorData, MentorStartup } from "@/lib/mentor/types";
import { mentorRoutes } from "@/lib/portal/routes";
import { useMentorSession } from "@/lib/portal/session-context";

type TabId = AssignmentStatus;

/** The three tabs and what an empty one says. New = assigned, not started; Active = mentoring now; Ended = closed (M-24). */
const TABS: Array<{ id: TabId; label: string; empty: [string, string, string] }> = [
  { id: "new", label: "New", empty: ["inbox", "No new startups", "When AmpliNxt assigns a startup to you, it appears here."] },
  { id: "active", label: "Active", empty: ["rocket_launch", "No active startups", "Startups you are mentoring now appear here."] },
  { id: "ended", label: "Ended", empty: ["flag", "No ended mentorships", "Startups you have finished mentoring appear here."] },
];

/** "Today", "Yesterday", "5 days ago", or a date after a month. */
function agoText(ms: number, now: number): string {
  const days = Math.floor((now - ms) / DAY);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 30 ? `${days} days ago` : formatDateGb(ms);
}
/** "Today" / "Yesterday" read lower-case after a word ("Assigned yesterday"); dates stay as they are. */
const agoInline = (ms: number, now: number) => {
  const text = agoText(ms, now);
  return /^(Today|Yesterday)$/.test(text) ? text.toLowerCase() : text;
};

function FocusChips({ list }: { list: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((focus) => (
        <span key={focus} className="px-2.5 py-0.5 rounded-full text-label-sm whitespace-nowrap bg-surface-container-low text-on-surface-variant">
          {focus}
        </span>
      ))}
    </div>
  );
}

const StageBadge = ({ stage }: { stage: string }) => <span className="inline-flex px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary-container text-label-sm whitespace-nowrap">{stage}</span>;

/**
 * Startup requests (Mentor PRD M-17): the startups AmpliNxt assigned to this mentor, in tabs
 * New · Active · Ended, with a name search. A table on tablet and up, stacked cards on phones.
 * The mentor never accepts or declines here: AmpliNxt does the matching.
 */
export function RequestsScreen({ data, initialTab }: { data: MentorData; initialTab: TabId }) {
  const [tab, setTab] = useState<TabId>(initialTab);
  const [query, setQuery] = useState("");
  const now = data.now;
  const readOnly = useMentorSession().access === "ended"; // the profile cannot be edited after the association has ended

  // Capacity: startups assigned now (not ended) against the maximum set in Profile.
  const capacity = data.capacity; // from the server
  const used = data.assignments.filter((a) => a.status !== "ended").length;
  const left = Math.max(0, capacity - used);
  const percent = Math.min(100, Math.round((used / capacity) * 100));

  const startupOf = (id: string) => data.startups.find((s) => s.id === id);
  const inTab = data.assignments.filter((a) => a.status === tab).sort((x, y) => (y.endedAt ?? y.assignedAt) - (x.endedAt ?? x.assignedAt));
  const q = query.trim().toLowerCase();
  const list = inTab.filter((a) => !q || (startupOf(a.startupId)?.name.toLowerCase().includes(q) ?? false));
  const rows = list.flatMap((a) => {
    const s = startupOf(a.startupId);
    return s ? [{ a, s }] : [];
  });
  const empty = rows.length === 0;
  const tabInfo = TABS.find((t) => t.id === tab) ?? TABS[0]!;
  const searching = q !== "" && inTab.length > 0;

  /** Opens a tab and keeps it in the address (no reload), so links and Back keep it. */
  function openTab(id: TabId) {
    setTab(id);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", id);
    window.history.replaceState(null, "", `?${params.toString()}`);
  }

  const dateText = (a: Assignment) => (a.status === "ended" && a.endedAt ? `Ended ${agoInline(a.endedAt, now)}` : agoText(a.assignedAt, now));

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8 pb-24 md:pb-12">
      {/* Title + capacity (information only: AmpliNxt checks capacity before assigning) */}
      <div className="mb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-headline-md text-text-heading">Startup requests</h1>
          <p className="text-body-md text-text-caption mt-1">Startups AmpliNxt has assigned to you. Open one to read its goal before your first session.</p>
        </div>
        <div className="bg-surface-card rounded-xl shadow-sm p-4 lg:min-w-[300px]">
          <div className="flex items-center justify-between gap-3 text-label-md">
            <span className="flex items-center gap-1.5 text-on-surface-variant">
              <Icon name="pie_chart" size={18} filled className="text-primary-container" />
              Your capacity
            </span>
            <span className="text-text-heading">{`${used} of ${capacity} startups · ${left ? `${left} ${left === 1 ? "slot" : "slots"} left` : "Full"}`}</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-surface-container-high overflow-hidden" role="progressbar" aria-label="Capacity used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <div className="h-2 rounded-full bg-linear-to-r from-gradient-start to-gradient-end" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-1.5 text-body-sm text-text-caption">
            Set in your profile (max startups).{" "}
            {!readOnly && (
              <Link href={`${mentorRoutes.profile}?tab=edit`} className="text-secondary hover:underline">
                Change
              </Link>
            )}
          </p>
        </div>
      </div>

      {/* Tabs (New · Active · Ended) + search by startup name */}
      <div className="mb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div role="tablist" aria-label="Request status" className="no-scrollbar flex items-center gap-1 p-1 rounded-xl bg-surface-container-low overflow-x-auto self-start max-w-full">
          {TABS.map((t) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => openTab(t.id)}
                className={`shrink-0 h-9 px-4 rounded-lg text-label-md flex items-center gap-2 transition-colors ${on ? "bg-surface-card text-primary-container shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}
              >
                <span>{t.label}</span>
                <span className={`px-2 py-0.5 rounded-full text-label-sm ${on ? "bg-surface-container-high text-primary-container" : "bg-white/70 text-text-caption"}`}>{data.assignments.filter((a) => a.status === t.id).length}</span>
              </button>
            );
          })}
        </div>
        <div className="relative w-full md:max-w-sm">
          <Icon name="search" size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-caption pointer-events-none" />
          <label htmlFor="search" className="sr-only">
            Search by startup name
          </label>
          <input
            id="search"
            type="search"
            maxLength={80}
            autoComplete="off"
            placeholder="Search by startup name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-4 rounded-lg bg-surface-card shadow-sm border border-border-subtle text-body-md text-on-surface placeholder:text-text-caption focus:outline-hidden focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container"
          />
        </div>
      </div>

      {/* Tablet and up: table */}
      <section className={`${empty ? "hidden" : "hidden md:block"} bg-surface-card rounded-xl shadow-sm overflow-hidden`} aria-label="Assigned startups">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-surface-container-low text-label-sm uppercase tracking-wider text-text-caption">
              <tr>
                <th scope="col" className="py-3 px-5">Startup</th>
                <th scope="col" className="py-3 px-4">Category</th>
                <th scope="col" className="py-3 px-4">Stage</th>
                <th scope="col" className="py-3 px-4 min-w-[260px]">Goal</th>
                <th scope="col" className="py-3 px-4">Focus areas</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">{tab === "ended" ? "Ended" : "Assigned"}</th>
                <th scope="col" className="py-3 px-5 text-right">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <MovingList as="tbody" className="divide-y divide-border-subtle">
              {rows.map(({ a, s }) => (
                <TableRow key={a.id} a={a} s={s} date={dateText(a)} />
              ))}
            </MovingList>
          </table>
        </div>
        <p className="px-5 py-3 border-t border-border-subtle text-body-sm text-text-caption">
          {`Showing ${list.length} of ${inTab.length} ${tab === "new" ? "new" : tab}${inTab.length === 1 ? " startup" : " startups"}`}
        </p>
      </section>

      {/* Phones: stacked cards */}
      {!empty && (
        <MovingList className="md:hidden space-y-3" aria-label="Assigned startups">
          {rows.map(({ a, s }) => (
            <StartupCard key={a.id} a={a} s={s} when={a.status === "ended" ? dateText(a) : `Assigned ${agoInline(a.assignedAt, now)}`} />
          ))}
        </MovingList>
      )}

      {/* Empty state: nothing in this tab, or no search match */}
      {empty && (
        <MentorEmpty
          art={!searching && tab === "new" ? "requests" : undefined}
          icon={searching ? "search_off" : tabInfo.empty[0]}
          title={searching ? `No startups match "${query.trim()}"` : tabInfo.empty[1]}
          text={searching ? "Check the spelling or clear the search." : tabInfo.empty[2]}
        >
          {searching && (
            <button type="button" onClick={() => setQuery("")} className="mt-4 h-10 px-4 rounded-lg bg-surface-container-low text-primary-container text-label-md hover:bg-surface-container-high">
              Clear search
            </button>
          )}
          {!searching && tab === "new" && !readOnly && (
            <Link href={`${mentorRoutes.profile}?tab=edit`} className="mt-4 h-10 px-3 rounded-lg text-label-md text-primary-container hover:bg-surface-container-low inline-flex items-center gap-1.5">
              <span>Keep your expertise up to date</span>
              <Icon name="arrow_forward" size={18} />
            </Link>
          )}
        </MentorEmpty>
      )}

      <p className="mt-4 px-4 py-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
        <Icon name="info" size={18} className="text-secondary shrink-0" />
        <span>Startups send their requests to AmpliNxt. AmpliNxt matches them to mentors and sets up every session, so there is nothing to accept or decline here.</span>
      </p>
    </div>
  );
}

/** One table row (tablet and up). */
function TableRow({ a, s, date }: { a: Assignment; s: MentorStartup; date: string }) {
  return (
    <tr className="hover:bg-surface-container-low/50 transition-colors">
      <td className="py-4 px-5 whitespace-nowrap">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-lg bg-surface-container-high text-primary-container text-label-md flex items-center justify-center shrink-0">{s.initials}</span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-label-md text-text-heading">{s.name}</span>
              {a.status === "new" && <span className="px-1.5 py-0.5 rounded bg-primary-container text-on-primary text-[10px] font-bold uppercase tracking-wider">New</span>}
            </div>
            <span className="text-body-sm text-text-caption flex items-center gap-0.5">
              <Icon name="location_on" size={14} />
              <span>{s.city}</span>
            </span>
          </div>
        </div>
      </td>
      <td className="py-4 px-4 whitespace-nowrap text-body-md text-on-surface">{s.category}</td>
      <td className="py-4 px-4">
        <StageBadge stage={s.stage} />
      </td>
      <td className="py-4 px-4">
        <p className="text-body-md text-on-surface line-clamp-2 max-w-sm">{a.goal || "—"}</p>
      </td>
      <td className="py-4 px-4">
        <FocusChips list={a.focus} />
      </td>
      <td className="py-4 px-4 whitespace-nowrap text-body-sm text-text-caption">{date}</td>
      <td className="py-4 px-5 text-right whitespace-nowrap">
        <Link href={mentorRoutes.request(a.id)} aria-label={`View ${s.name}`} className="inline-flex items-center gap-1 h-9 px-4 rounded-lg bg-surface-container-low text-primary-container text-label-md hover:bg-primary-container hover:text-on-primary transition-colors">
          <span>View</span>
          <Icon name="arrow_forward" size={16} />
        </Link>
      </td>
    </tr>
  );
}

/** One card (phones). */
function StartupCard({ a, s, when }: { a: Assignment; s: MentorStartup; when: string }) {
  return (
    <li>
      <Link href={mentorRoutes.request(a.id)} aria-label={`View ${s.name}`} className="block bg-surface-card rounded-xl shadow-sm p-4 active:scale-[0.99] transition-transform">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-lg bg-surface-container-high text-primary-container text-label-md flex items-center justify-center shrink-0">{s.initials}</span>
            <div className="min-w-0">
              <h2 className="text-title text-text-heading truncate">{s.name}</h2>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant text-label-sm">{s.category}</span>
                <StageBadge stage={s.stage} />
              </div>
            </div>
          </div>
          {a.status === "new" && <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-label-sm shrink-0">New</span>}
        </div>
        <div className="mt-3 p-3 rounded-lg bg-surface-container-low">
          <p className="flex items-center gap-1.5 text-label-sm uppercase tracking-wider text-text-caption">
            <Icon name="flag" size={14} className="text-primary-container" />
            <span>Goal</span>
          </p>
          <p className="mt-1 text-body-md text-on-surface">{a.goal || "—"}</p>
        </div>
        <div className="mt-3">
          <FocusChips list={a.focus} />
        </div>
        <div className="mt-3 pt-3 border-t border-border-subtle flex items-center justify-between">
          <span className="flex items-center gap-1 text-body-sm text-text-caption">
            <Icon name="schedule" size={15} />
            <span>{when}</span>
          </span>
          <span className="flex items-center gap-1 text-label-md text-primary-container">
            <span>View</span>
            <Icon name="arrow_forward" size={18} />
          </span>
        </div>
      </Link>
    </li>
  );
}
