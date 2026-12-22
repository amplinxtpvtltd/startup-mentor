"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { timeAgo } from "@/lib/datetime";
import { usePortalSession } from "@/lib/portal/session-context";
import type { PortalNotification } from "@/lib/portal/types";

/**
 * "Notifications" card of the dashboard: the latest few, newest first. Hidden on
 * phones (below 640px), where the header bell does the same job.
 *
 * Clicking a row opens its page and marks it read (same read state as the bell).
 * "View all" opens the bell panel.
 */
export function NotificationsCard({
  notifications,
  onViewAll,
}: {
  notifications: Array<PortalNotification & { isRead: boolean }>;
  onViewAll: () => void;
}) {
  const { markRead } = usePortalSession();
  // Worked out once when the card first shows, so "2h ago" does not change while the page is open.
  const [now] = useState(() => Date.now());

  return (
    <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-5 hidden sm:flex flex-col" aria-labelledby="notif-h">
      <div className="flex items-center justify-between mb-3">
        <h2 id="notif-h" className="text-title text-text-heading">
          Notifications
        </h2>
        <button type="button" onClick={onViewAll} className="text-label-md text-primary-container hover:underline">
          View all
        </button>
      </div>
      <ul className="flex flex-col divide-y divide-border-subtle">
        {notifications.map((n) => (
          <li key={n.id}>
            <Link href={n.href} onClick={() => markRead(n.id)} className="flex items-start gap-3 group py-3">
              <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${n.tone}`}>
                <Icon name={n.icon} size={16} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-label-md text-text-heading truncate group-hover:underline">{n.title}</span>
                  <span className="text-body-sm text-text-caption shrink-0">{timeAgo(n.at, now)}</span>
                </span>
                <span className="block text-body-sm text-text-caption mt-0.5 line-clamp-2">{n.body}</span>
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
    </section>
  );
}
