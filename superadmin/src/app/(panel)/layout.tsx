/**
 * Layout of every logged-in panel page (route group "(panel)": the name in brackets
 * is not part of the address).
 *
 * Runs on the server for each request:
 *  1. `requireSession()` checks the session (no session → /login).
 *  2. Builds the menu for this role only (RBAC map, Superadmin PRD §4.2).
 *  3. Loads menu badges and the bell list. If that fails, the pages still work:
 *     badges are left out and the bell says the list could not be loaded.
 *
 * Each page ALSO calls `requireSection(...)` itself, because a layout does not run
 * again on every navigation and pages render in parallel with it.
 */
import { AdminShell } from "@/components/shell/AdminShell";
import { NAV_ITEMS } from "@/components/shell/nav";
import { ROLE_LABEL, canView } from "@/lib/auth/rbac";
import { requireSession } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { initialsOf } from "@/lib/format";
import { getShellData, type ShellData } from "@/lib/shell";
import { logoutAction, markAllReadAction } from "./actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const items = NAV_ITEMS.filter((item) => canView(session.role, item.section));

  // Badges and notifications are helpful but not essential: never let them break the page.
  let shell: ShellData | null = null;
  try {
    shell = await getShellData();
  } catch (error) {
    console.error("[panel] shell data failed:", error instanceof Error ? error.message : error);
  }

  // One "now" for this render, passed down so "5 min ago" matches on server and browser.
  const now = currentTime();

  return (
    <AdminShell
      user={{ fullName: session.fullName, initials: initialsOf(session.fullName), roleLabel: ROLE_LABEL[session.role] }}
      items={items}
      badges={shell?.badges ?? {}}
      notifications={shell?.notifications ?? null}
      now={now}
      logoutAction={logoutAction}
      markAllReadAction={markAllReadAction}
    >
      {children}
    </AdminShell>
  );
}
