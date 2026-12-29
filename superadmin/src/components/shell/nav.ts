/**
 * The panel menu: 11 items in a fixed order (Superadmin PRD §4.1; Users added
 * 15 Dec 2026, Mentors moved under Users 16 Dec 2026), the 4 mobile footer tabs,
 * and the "back" target of each detail page.
 *
 * Plain data, no React: the shell and the tests both read it.
 */
import type { Section } from "@/lib/auth/rbac";
import { adminRoutes } from "@/lib/routes";
import type { MenuBadges } from "@/lib/shell";

export interface NavItem {
  section: Section;
  label: string;
  /** Material Symbols icon name. */
  icon: string;
  href: string;
  /** First path part(s) that belong to this item, so sub-pages keep it highlighted. */
  match: readonly string[];
  /** Which pending count to show as a red badge. */
  badge?: keyof MenuBadges;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { section: "dashboard", label: "Dashboard", icon: "dashboard", href: adminRoutes.dashboard, match: ["dashboard"] },
  // Mentor pages (invite, approve, association, add) open from Users, so Users stays highlighted on them.
  { section: "users", label: "Users", icon: "group", href: adminRoutes.users, match: ["users", "mentors"], badge: "users" },
  { section: "requests", label: "Requests", icon: "inbox", href: adminRoutes.requests(), match: ["requests"], badge: "requests" },
  { section: "cohorts", label: "Cohorts", icon: "groups_3", href: adminRoutes.cohorts, match: ["cohorts"] },
  { section: "applications", label: "Applications", icon: "description", href: adminRoutes.applications(), match: ["applications"], badge: "applications" },
  { section: "monitoring", label: "Monitoring", icon: "monitoring", href: adminRoutes.monitoring(), match: ["monitoring"] },
  { section: "bootcamp", label: "Boot Camp", icon: "school", href: adminRoutes.bootCamp, match: ["boot-camp"] },
  { section: "investors", label: "Investor Connect", icon: "handshake", href: adminRoutes.investorConnect, match: ["investor-connect"] },
  { section: "sops", label: "SOPs", icon: "menu_book", href: adminRoutes.sops, match: ["sops"] },
  { section: "support", label: "Support", icon: "support_agent", href: adminRoutes.support, match: ["support"], badge: "support" },
  { section: "reports", label: "Reports & Settings", icon: "settings", href: adminRoutes.reports(), match: ["reports-settings"] },
];

/** Mobile footer tabs (PRD §4.1): Dashboard · Requests · Applications · Users. */
export const FOOTER_SECTIONS: readonly Section[] = ["dashboard", "requests", "applications", "users"];

/** The menu item a path belongs to (first path part), or undefined (system pages). */
export function activeItem(pathname: string): NavItem | undefined {
  const first = pathname.split("/")[1] ?? "";
  return NAV_ITEMS.find((item) => item.match.includes(first));
}

/**
 * Detail pages: on mobile the top bar shows a back arrow instead of the hamburger,
 * and the footer tabs are left out (PRD page type "detail page").
 * Returns where the arrow goes, or null for a list page.
 */
export function backTarget(pathname: string): { href: string; label: string } | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const [first, second] = parts;
  switch (first) {
    case "mentors":
      if (second === "review") return { href: adminRoutes.mentors("approve"), label: "Back to Mentors" };
      if (second === "association") return { href: adminRoutes.mentors("association"), label: "Back to Mentors" };
      return { href: adminRoutes.mentors(), label: "Back to Mentors" };
    case "applications":
      if (second === "onboarding") return { href: adminRoutes.applications("onboarding"), label: "Back to Applications" };
      if (second === "profile-edits") return { href: adminRoutes.applications("profile-edits"), label: "Back to Applications" };
      return { href: adminRoutes.applications(), label: "Back to Applications" };
    case "requests":
      return { href: adminRoutes.requests(), label: "Back to Requests" };
    case "monitoring":
      return { href: adminRoutes.monitoring(), label: "Back to Monitoring" };
    case "boot-camp":
      return { href: adminRoutes.bootCamp, label: "Back to Boot Camp" };
    case "support":
      return { href: adminRoutes.support, label: "Back to Support" };
    default:
      return null;
  }
}
