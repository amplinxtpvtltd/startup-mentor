"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { markNotificationsRead } from "./api";
import type { MentorAccess, PortalNotification, PortalSession, PortalUser, StartupAccess } from "./types";

/**
 * Gives every page inside the Startup / Mentor portal access to:
 *  - who is signed in (`user`) and their access state (`access`)
 *  - the notifications and which of them are read
 *
 * The layout (a server component) builds the session from the database with
 * `getPortalSession` and passes it to a `PortalSessionProvider` around the pages.
 *
 * Pages read it with `usePortalSession()`, or the narrower
 * `useStartupSession()` / `useMentorSession()` when they belong to one portal.
 */

interface PortalSessionValue {
  session: PortalSession;
  /** Notifications with their current read state. */
  notifications: Array<PortalNotification & { isRead: boolean }>;
  unreadCount: number;
  /** Marks one notification read (called when it is opened). */
  markRead: (id: string) => void;
  /** Marks every notification read. */
  markAllRead: () => void;
}

const PortalSessionContext = createContext<PortalSessionValue | null>(null);

/**
 * Saves the read list on the server without making the person wait (the screen has already updated).
 * If the save fails, nothing breaks: the same notifications simply show as unread again on the next load.
 */
function saveRead(role: PortalSession["role"], readIds: string[]): void {
  markNotificationsRead(role, readIds).catch(() => {});
}

export function PortalSessionProvider({ session, children }: { session: PortalSession; children: ReactNode }) {
  // Which notifications are read. Starts from the `read` flags the server sent.
  const [readIds, setReadIds] = useState<string[]>(() =>
    session.notifications.filter((n) => n.read).map((n) => n.id),
  );

  const markRead = useCallback(
    (id: string) => {
      setReadIds((current) => {
        if (current.includes(id)) return current;
        const next = [...current, id];
        saveRead(session.role, next);
        return next;
      });
    },
    [session.role],
  );

  const markAllRead = useCallback(() => {
    const next = session.notifications.map((n) => n.id);
    setReadIds(next);
    saveRead(session.role, next);
  }, [session.notifications, session.role]);

  const value = useMemo<PortalSessionValue>(() => {
    const notifications = session.notifications.map((n) => ({ ...n, isRead: readIds.includes(n.id) }));
    return {
      session,
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length,
      markRead,
      markAllRead,
    };
  }, [session, readIds, markRead, markAllRead]);

  return <PortalSessionContext.Provider value={value}>{children}</PortalSessionContext.Provider>;
}

/** The session. Throws if used outside the portal layout (that would be a coding mistake). */
export function usePortalSession(): PortalSessionValue {
  const value = useContext(PortalSessionContext);
  if (!value) throw new Error("usePortalSession must be used inside a PortalSessionProvider");
  return value;
}

/** Startup pages: the signed-in founder and the startup's access state. */
export function useStartupSession(): { user: PortalUser; access: StartupAccess } {
  const { session } = usePortalSession();
  if (session.role !== "startup") throw new Error("useStartupSession used outside the Startup portal");
  return { user: session.user, access: session.access };
}

/** Mentor pages: the signed-in mentor and their access state. */
export function useMentorSession(): { user: PortalUser; access: MentorAccess } {
  const { session } = usePortalSession();
  if (session.role !== "mentor") throw new Error("useMentorSession used outside the Mentor portal");
  return { user: session.user, access: session.access };
}
