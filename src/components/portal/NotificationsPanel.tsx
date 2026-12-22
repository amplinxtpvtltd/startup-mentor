"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { isTodayIst, timeAgo } from "@/lib/datetime";
import { mentorRoutes } from "@/lib/portal/routes";
import { usePortalSession } from "@/lib/portal/session-context";
import { STARTUP_NOTIFICATION_FILTERS } from "./nav-config";

/**
 * The bell's slide-over panel (Startup PRD S-18, Mentor PRD M-27).
 *
 * Built on the browser's <dialog>, so Esc closes it, Tab stays inside it and
 * focus goes back to the bell afterwards.
 *
 * Startup: unread pill, "Mark all as read", filter chips, groups "Today" / "Earlier".
 * Mentor:  one list (newest first), "Mark all read" and a "View all" button to the full page.
 *
 * Clicking an item opens its page and marks it read. The list is only built
 * while the panel is open, so "x minutes ago" is worked out once per opening.
 */
/** Mentor panel time text: "5 min ago", "3 h ago", "Yesterday", "4 days ago". */
function mentorAgo(at: number, now: number): string {
  const minutes = Math.round((now - at) / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  const days = Math.round(minutes / 1440);
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

export function NotificationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { session, notifications, unreadCount, markRead, markAllRead } = usePortalSession();
  const ref = useRef<HTMLDialogElement>(null);
  const isStartup = session.role === "startup";

  // The moment the panel was opened, used for "5m ago" and the Today / Earlier groups.
  const [openedAt, setOpenedAt] = useState(0);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setOpenedAt(Date.now()); // stamp the opening time once per open
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, [open]);

  // Startup filter chips: All, Unread, then one chip for each category that has notifications.
  const chips: Array<[string, string]> = [["all", "All"], ["unread", "Unread"]];
  if (isStartup) {
    for (const [key, label] of Object.entries(STARTUP_NOTIFICATION_FILTERS)) {
      if (notifications.some((n) => n.category === key)) chips.push([key, label]);
    }
  }
  const passes = (n: (typeof notifications)[number]) =>
    filter === "all" ? true : filter === "unread" ? !n.isRead : n.category === filter;

  const sorted = [...notifications].sort((a, b) => b.at - a.at);
  const visible = sorted.filter(passes);

  /** One notification row. */
  function Item({ n }: { n: (typeof notifications)[number] }) {
    return (
      <li className="mb-1.5">
        <Link
          href={n.href}
          onClick={() => {
            markRead(n.id);
            onClose();
          }}
          className={`flex items-start gap-3 p-3 rounded-xl group ${n.isRead ? "hover:bg-surface-container-low" : "bg-surface-container-low hover:bg-surface-container"}`}
        >
          <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${n.tone}`}>
            <Icon name={n.icon} size={16} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex items-center justify-between gap-2">
              <span className="text-label-md text-text-heading truncate group-hover:underline">{n.title}</span>
              <span className="text-body-sm text-text-caption shrink-0">{timeAgo(n.at, openedAt)}</span>
            </span>
            <span className="block text-body-sm text-text-caption mt-0.5">{n.body}</span>
          </span>
          {!n.isRead && (
            <>
              <span aria-hidden="true" className="w-2 h-2 rounded-full bg-primary-container mt-2 shrink-0" />
              <span className="sr-only">(unread)</span>
            </>
          )}
        </Link>
      </li>
    );
  }

  /** Startup groups: Today and Earlier. */
  const groups: Array<[string, typeof visible]> = isStartup
    ? [
        ["Today", visible.filter((n) => isTodayIst(n.at, openedAt))],
        ["Earlier", visible.filter((n) => !isTodayIst(n.at, openedAt))],
      ]
    : [["", visible]];

  return (
    <dialog
      ref={ref}
      aria-labelledby="notif-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose(); // click on the dimmed area
      }}
      className={`panel-right fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-full ${isStartup ? "sm:w-[440px]" : "sm:w-96"} max-w-none p-0 bg-surface-card text-on-surface shadow-2xl backdrop:bg-on-surface/40`}
    >
      {open && !isStartup && (
        <div className="h-full flex flex-col">
          <div className="h-14 px-4 flex items-center justify-between border-b border-border-subtle shrink-0">
            <h2 id="notif-title" className="text-title text-text-heading">
              Notifications
            </h2>
            <div className="flex items-center gap-1">
              <button type="button" onClick={markAllRead} className="h-9 px-3 rounded-lg text-label-md text-secondary hover:bg-surface-container-low">
                Mark all read
              </button>
              <button type="button" onClick={onClose} aria-label="Close notifications" className="w-10 h-10 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low">
                <Icon name="close" size={22} />
              </button>
            </div>
          </div>
          <ul className="flex-1 overflow-y-auto p-2">
            {sorted.length === 0 && <li className="p-6 text-center text-body-md text-text-caption">No notifications yet.</li>}
            {sorted.map((n) => (
              <li key={n.id}>
                <Link
                  href={n.href}
                  onClick={() => {
                    markRead(n.id);
                    onClose();
                  }}
                  className={`flex items-start gap-3 p-3 rounded-lg hover:bg-surface-container-low ${n.isRead ? "" : "bg-surface-container-low/60"}`}
                >
                  <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${n.tone}`}>
                    <Icon name={n.icon} size={18} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-label-md text-text-heading">{n.title}</span>
                    <span className="block text-body-sm text-on-surface-variant">{n.body}</span>
                    <span className="block text-body-sm text-text-caption mt-0.5">{mentorAgo(n.at, openedAt)}</span>
                  </span>
                  {!n.isRead && (
                    <>
                      <span aria-hidden="true" className="w-2 h-2 rounded-full bg-primary-container mt-2 shrink-0" />
                      <span className="sr-only">(unread)</span>
                    </>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <div className="p-3 border-t border-border-subtle shrink-0" style={{ paddingBottom: "max(.75rem, env(safe-area-inset-bottom))" }}>
            <Link href={mentorRoutes.notifications} onClick={onClose} className="h-10 w-full rounded-lg bg-surface-container-low text-primary-container text-label-md flex items-center justify-center hover:bg-surface-container-high">
              View all
            </Link>
          </div>
        </div>
      )}
      {open && isStartup && (
        <div className="h-full flex flex-col">
          <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-border-subtle shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 id="notif-title" className="text-headline-sm text-text-heading">
                  Notifications
                </h2>
                {isStartup && (
                  <span className={`px-2.5 py-0.5 rounded-full text-label-sm ${unreadCount ? "bg-surface-container-high text-primary-container" : "bg-surface-container text-text-caption"}`}>
                    {unreadCount ? `${unreadCount} unread` : "All caught up"}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={unreadCount === 0}
                  className="h-9 px-2 rounded-lg text-label-md text-primary-container hover:bg-surface-container-low flex items-center gap-1 disabled:opacity-40"
                >
                  <Icon name="done_all" size={16} />
                  <span className="hidden sm:inline">Mark all as read</span>
                  <span className="sm:hidden">Mark all read</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close notifications"
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-outline hover:bg-surface-container-low"
                >
                  <Icon name="close" />
                </button>
              </div>
            </div>

            {/* Filter chips (Startup). They scroll sideways on small screens. */}
            {isStartup && (
              <div role="group" aria-label="Filter notifications" className="flex items-center gap-1.5 overflow-x-auto mt-2 -mx-1 px-1 pb-0.5" style={{ scrollbarWidth: "none" }}>
                {chips.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                    className={`h-8 px-3 rounded-full text-label-sm whitespace-nowrap transition-colors ${filter === key ? "bg-primary-container text-on-primary" : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-3">
            {notifications.length === 0 && <p className="text-body-md text-text-caption text-center py-10">No notifications yet.</p>}
            {notifications.length > 0 && visible.length === 0 && (
              <p className="text-body-md text-text-caption text-center py-10">
                {filter === "unread" ? "You're all caught up." : "No notifications here."}
              </p>
            )}
            {groups.map(([heading, items]) =>
              items.length === 0 ? null : (
                <section key={heading || "all"}>
                  {heading && (
                    <div className="flex items-center justify-between px-2 mt-2 mb-1.5">
                      <h3 className="text-label-sm uppercase tracking-wider text-text-caption">{heading}</h3>
                      {items.some((n) => !n.isRead) && (
                        <span className="text-label-sm text-primary-container">{items.filter((n) => !n.isRead).length} new</span>
                      )}
                    </div>
                  )}
                  <ul>
                    {items.map((n) => (
                      <Item key={n.id} n={n} />
                    ))}
                  </ul>
                </section>
              ),
            )}
          </div>

        </div>
      )}
    </dialog>
  );
}
