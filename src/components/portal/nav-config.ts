/**
 * What the side menu, mobile tabs and mobile page title contain for each portal.
 *
 * The menu is drawn from these lists, so adding a screen to the menu is one line here.
 * "Locked" items are shown greyed with a lock and are NOT links. The access state
 * that decides this comes from the server (PortalSession); the browser never decides.
 */
import { mentorRoutes, startupRoutes } from "@/lib/portal/routes";
import type { MentorAccess, StartupAccess } from "@/lib/portal/types";

export interface NavItem {
  key: string;
  label: string;
  /** Material Symbols icon name. */
  icon: string;
  href: string;
  /** Address prefixes that make this item "current" (a detail page keeps its parent lit). */
  matches: string[];
  /** Locked items are not links. */
  locked?: boolean;
  /** Tooltip / screen-reader text explaining why it is locked. */
  lockText?: string;
}

/** True when the current address belongs to this menu item. */
export function isNavActive(item: NavItem, pathname: string): boolean {
  return item.matches.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

const DOCS_LOCK = "Unlocks after your documents are verified";

/** Startup sidebar (Startup PRD §2.2 and §4.2). */
export function startupNav(access: StartupAccess): NavItem[] {
  const onboarded = access === "ONBOARDED";
  const selected = access === "SELECTED" || onboarded;
  return [
    { key: "dashboard", label: "Dashboard", icon: "dashboard", href: startupRoutes.dashboard, matches: [startupRoutes.dashboard] },
    { key: "application", label: "Application & Selection", icon: "fact_check", href: startupRoutes.application, matches: [startupRoutes.application] },
    // Onboarding opens when the startup is selected.
    { key: "onboarding", label: "Onboarding", icon: "how_to_reg", href: startupRoutes.onboarding, matches: [startupRoutes.onboarding], locked: !selected, lockText: "Unlocks if your startup is selected" },
    // These three open only after AmpliNxt verifies the onboarding documents (ONBOARDED).
    { key: "bootcamp", label: "Boot Camp", icon: "school", href: startupRoutes.bootCamp, matches: [startupRoutes.bootCamp], locked: !onboarded, lockText: DOCS_LOCK },
    { key: "mentors", label: "Mentors", icon: "supervisor_account", href: startupRoutes.mentors, matches: [startupRoutes.mentors, startupRoutes.sessions], locked: !onboarded, lockText: DOCS_LOCK },
    { key: "investors", label: "Investor Connect", icon: "handshake", href: startupRoutes.investorConnect, matches: [startupRoutes.investorConnect], locked: !onboarded, lockText: DOCS_LOCK },
    { key: "profile", label: "Profile", icon: "account_circle", href: startupRoutes.profile, matches: [startupRoutes.profile] },
  ];
}

const ENDED_LOCK = "Locked: your association has ended";

/**
 * Mentor menu (Mentor PRD §4.2). Notifications and Profile are not here: the bell
 * and the avatar open them. When the association has ended, Find startups is locked
 * (no new offers), while Startup Requests and Sessions stay open read-only.
 */
export function mentorNav(access: MentorAccess): NavItem[] {
  const ended = access === "ended";
  return [
    { key: "dashboard", label: "Dashboard", icon: "dashboard", href: mentorRoutes.dashboard, matches: [mentorRoutes.dashboard, mentorRoutes.associationEnded] }, // the "association ended" page takes the dashboard's place
    { key: "requests", label: "Startup Requests", icon: "inbox", href: mentorRoutes.requests, matches: [mentorRoutes.requests] },
    { key: "sessions", label: "Sessions", icon: "calendar_today", href: mentorRoutes.sessions, matches: [mentorRoutes.sessions] },
    { key: "find", label: "Find startups", icon: "rocket_launch", href: mentorRoutes.startups, matches: [mentorRoutes.startups], locked: ended, lockText: ENDED_LOCK },
  ];
}

/** Mentor mobile footer tabs: Home · Requests · Sessions · Startups · Profile. */
export function mentorTabs(access: MentorAccess): NavItem[] {
  const ended = access === "ended";
  return [
    { key: "home", label: "Home", icon: "dashboard", href: mentorRoutes.dashboard, matches: [mentorRoutes.dashboard, mentorRoutes.associationEnded] },
    { key: "requests", label: "Requests", icon: "inbox", href: mentorRoutes.requests, matches: [mentorRoutes.requests] },
    { key: "sessions", label: "Sessions", icon: "calendar_today", href: mentorRoutes.sessions, matches: [mentorRoutes.sessions] },
    { key: "startups", label: "Startups", icon: "rocket_launch", href: mentorRoutes.startups, matches: [mentorRoutes.startups], locked: ended, lockText: ENDED_LOCK },
    { key: "profile", label: "Profile", icon: "badge", href: mentorRoutes.profile, matches: [mentorRoutes.profile] },
  ];
}

/** Page title shown in the Mentor header on phones. The longest matching address wins. */
const MENTOR_TITLES: Array<[string, string]> = [
  [mentorRoutes.dashboard, "Dashboard"],
  [mentorRoutes.requests, "Startup Requests"],
  ["/mentor/requests/", "Startup Requests"],
  [mentorRoutes.sessions, "Sessions"],
  ["/mentor/sessions/", "Session notes"],
  [mentorRoutes.startups, "Find startups"],
  ["/mentor/startups/", "Startup profile"],
  [mentorRoutes.profile, "Profile"],
  [mentorRoutes.notifications, "Notifications"],
  [mentorRoutes.associationEnded, "Dashboard"],
  ["/mentor/offline", "Offline"],
  ["/mentor/something-went-wrong", "Something went wrong"],
];

export function mentorTitleFor(pathname: string): string {
  let best = "";
  let title = "AECO Collective";
  for (const [prefix, label] of MENTOR_TITLES) {
    if ((pathname === prefix || pathname.startsWith(prefix)) && prefix.length > best.length) {
      best = prefix;
      title = label;
    }
  }
  return title;
}

/** Bell panel filter chips per portal. A chip is shown only when a notification of that kind exists. */
export const STARTUP_NOTIFICATION_FILTERS: Record<string, string> = {
  application: "Application",
  mentoring: "Mentoring",
  investors: "Investors",
  program: "Program",
};
