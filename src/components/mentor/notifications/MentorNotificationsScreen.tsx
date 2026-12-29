"use client";

import Link from "next/link";
import { useState } from "react";
import { MovingList } from "@/components/motion/MovingList";
import { Icon } from "@/components/ui/Icon";
import { MentorEmpty } from "@/components/mentor/MentorEmpty";
import { formatNotificationTime, sameDayIst } from "@/lib/mentor/format";
import { mentorRoutes } from "@/lib/portal/routes";
import { usePortalSession } from "@/lib/portal/session-context";

/** The kinds of notification and the words shown on each item and on the filter chips (Mentor PRD M-27). */
const TYPES: Record<string, string> = { requests: "Requests", sessions: "Sessions", startups: "Startups", association: "Association" };
const CHIPS = [{ id: "all", label: "All" }, { id: "unread", label: "Unread" }, ...Object.entries(TYPES).map(([id, label]) => ({ id, label }))];

/** The kind of a notification follows from the page it opens. */
function kindOf(href: string): string {
  if (href.startsWith(mentorRoutes.sessions)) return "sessions";
  if (href.startsWith(mentorRoutes.requests)) return "requests";
  if (href.startsWith(mentorRoutes.startups)) return "startups";
  return "association";
}

/**
 * Notifications page (Mentor PRD M-27): every notification, newest first, in groups "Today" and "Earlier",
 * with filter chips and "Mark all as read". The read state is shared with the bell panel.
 * The filter lives in the address (?filter=), so Back and shared links keep it.
 */
export function MentorNotificationsScreen({ now, initialFilter }: { now: number; initialFilter: string }) {
  const { notifications, unreadCount, markRead, markAllRead } = usePortalSession();
  const [filter, setFilter] = useState(CHIPS.some((c) => c.id === initialFilter) ? initialFilter : "all");
  const [announce, setAnnounce] = useState("");

  const sorted = [...notifications].sort((a, b) => b.at - a.at);
  const matches = (n: (typeof sorted)[number], f: string) => f === "all" || (f === "unread" ? !n.isRead : kindOf(n.href) === f);
  const shown = sorted.filter((n) => matches(n, filter));
  const groups = [
    { label: "Today", items: shown.filter((n) => sameDayIst(n.at, now)) },
    { label: "Earlier", items: shown.filter((n) => !sameDayIst(n.at, now)) },
  ];
  const none = sorted.length === 0;
  const caughtUp = filter === "unread";

  /** Opens a filter and keeps it in the address (no reload). */
  function chooseFilter(id: string) {
    setFilter(id);
    const params = new URLSearchParams(window.location.search);
    if (id === "all") params.delete("filter");
    else params.set("filter", id);
    const text = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (text ? `?${text}` : ""));
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-6 lg:pt-8 pb-24 md:pb-12">
      <div className="max-w-3xl">
        {/* Title row: "N new" badge + Mark all as read (disabled when nothing is unread) */}
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-headline-md text-text-heading">Notifications</h1>
            {unreadCount > 0 && <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-label-sm">{`${unreadCount} new`}</span>}
          </div>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={() => {
              markAllRead();
              setAnnounce("Marked all as read");
            }}
            className="shrink-0 h-10 px-3 rounded-lg text-label-md text-secondary hover:bg-surface-container-low disabled:text-text-caption disabled:hover:bg-transparent disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            <Icon name="done_all" size={20} />
            <span>Mark all as read</span>
          </button>
        </div>

        {/* Filter chips: they scroll sideways on phones */}
        <div role="group" aria-label="Filter notifications" className="no-scrollbar mb-5 flex items-center gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          {CHIPS.map((chip) => {
            const on = chip.id === filter;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={on}
                onClick={() => chooseFilter(chip.id)}
                className={`shrink-0 h-9 px-3 rounded-full text-label-md flex items-center gap-1.5 transition-colors ${on ? "bg-primary-container text-on-primary" : "bg-surface-card text-on-surface-variant ring-1 ring-border-subtle hover:bg-surface-container-low"}`}
              >
                <span>{chip.label}</span>
                <span className={`text-body-sm ${on ? "text-on-primary/80" : "text-text-caption"}`}>{sorted.filter((n) => matches(n, chip.id)).length}</span>
              </button>
            );
          })}
        </div>

        {/* Groups: Today / Earlier */}
        <div className="space-y-6">
          {groups.map(
            (group) =>
              group.items.length > 0 && (
                <section key={group.label}>
                  <h2 className="mb-2 px-1 text-label-sm uppercase tracking-wider text-text-caption">{group.label}</h2>
                  <MovingList aria-label={group.label} className="bg-surface-card rounded-xl shadow-sm overflow-hidden divide-y divide-border-subtle">
                    {group.items.map((n) => (
                      <li key={n.id}>
                        {/* Opening a notification marks it read (the browser then follows the link). */}
                        <Link href={n.href} onClick={() => !n.isRead && markRead(n.id)} className={`flex items-start gap-3 p-4 transition-colors hover:bg-surface-container-low ${n.isRead ? "" : "bg-surface-container-low/60"}`}>
                          <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${n.tone}`}>
                            <Icon name={n.icon} size={20} />
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="flex items-start justify-between gap-3">
                              <span className={`text-label-md ${n.isRead ? "text-on-surface-variant" : "text-text-heading"}`}>{n.title}</span>
                              <span className="text-body-sm text-text-caption shrink-0 whitespace-nowrap">{formatNotificationTime(n.at, now)}</span>
                            </span>
                            <span className="block text-body-md text-on-surface-variant mt-0.5">{n.body}</span>
                            <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-surface-container-low text-label-sm text-secondary">{TYPES[kindOf(n.href)]}</span>
                          </span>
                          <span className={`w-2.5 h-2.5 mt-1.5 rounded-full shrink-0 ${n.isRead ? "bg-transparent" : "bg-primary-container"}`} role={n.isRead ? undefined : "img"} aria-label={n.isRead ? undefined : "Unread"} />
                        </Link>
                      </li>
                    ))}
                  </MovingList>
                </section>
              ),
          )}
        </div>

        {/* Empty state: nothing at all / nothing unread / nothing in this category */}
        {shown.length === 0 && (
          <MentorEmpty
            art={none || caughtUp ? "notifications" : undefined}
            icon={none || caughtUp ? "notifications_off" : "filter_alt_off"}
            title={none || caughtUp ? "You’re all caught up" : "Nothing here"}
            text={none ? "New updates will appear here." : caughtUp ? "You have read every notification." : "You have no notifications in this category."}
          >
            {!none && (
              <button type="button" onClick={() => chooseFilter("all")} className="mt-4 h-10 px-4 rounded-lg bg-primary-container text-on-primary text-label-md hover:bg-primary-hover">
                Show all notifications
              </button>
            )}
          </MentorEmpty>
        )}

        {/* Live region: announces "Marked all as read" to screen readers */}
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </div>
    </div>
  );
}
