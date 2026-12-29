/**
 * Data the panel frame needs on every page: menu count badges and the bell list.
 * Server-only seam (called from the panel layout and a server action).
 *
 *  - Badges: `admin_shell_counts()`. A count the role may not see comes back empty.
 *  - Bell: `notifications` (RLS: a person reads and marks only their own rows).
 */
import { must, toMs } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { adminRoutes } from "@/lib/routes";

/** Pending counts shown as red badges on menu items. Missing / 0 = no badge. */
export interface MenuBadges {
  users?: number;
  requests?: number;
  applications?: number;
  support?: number;
}

/** One bell notification (Screen 29). `href` is a panel route from `@/lib/routes`. */
export interface AdminNotification {
  id: string;
  title: string;
  detail: string;
  /** When it happened (ms since 1970, UTC). */
  at: number;
  href: string;
  read: boolean;
}

export interface ShellData {
  badges: MenuBadges;
  notifications: AdminNotification[];
}

/** Badges and notifications for the signed-in team member. */
export async function getShellData(): Promise<ShellData> {
  const supabase = await createClient();
  const [counts, list] = await Promise.all([
    supabase.rpc("admin_shell_counts"),
    supabase.from("notifications").select("id, title, body, href, read_at, created_at").order("created_at", { ascending: false }).limit(20),
  ]);
  const badges = must("admin_shell_counts", counts) as Record<keyof MenuBadges, number | null>;
  return {
    badges: {
      users: badges.users ?? undefined,
      requests: badges.requests ?? undefined,
      applications: badges.applications ?? undefined,
      support: badges.support ?? undefined,
    },
    notifications: must("notifications", list).map((n) => ({
      id: n.id,
      title: n.title,
      detail: n.body,
      at: toMs(n.created_at),
      href: n.href ?? adminRoutes.dashboard,
      read: n.read_at !== null,
    })),
  };
}

/** Marks every notification of the signed-in team member as read. */
export async function markAllNotificationsRead(): Promise<void> {
  const supabase = await createClient();
  must("notifications", await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null));
}
