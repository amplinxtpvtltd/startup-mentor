import type { Role } from "@/lib/auth/role";

/**
 * Shapes shared by the portal shell (header, menu, bell, support) and every page.
 *
 * Production: the server builds a `PortalSession` for the signed-in person from
 * their token and database rows (identity, access state, notifications).
 * Prototype: `@/demo/DemoPortalSession` builds a fake one.
 */

/**
 * Where a startup is in the programme (Startup PRD §2.2). It decides which menu
 * items are open. The server sets it; the browser never decides.
 */
export type StartupAccess = "SUBMITTED" | "UNDER_REVIEW" | "SHORTLISTED" | "SELECTED" | "ONBOARDED";

/** Mentor status once approved (Mentor PRD §2.3). `ended` = association with AmpliNxt has ended. */
export type MentorAccess = "active" | "ended";

/** The signed-in person, as shown in the header and menu. */
export interface PortalUser {
  fullName: string;
  firstName: string;
  initials: string;
  email: string;
  /** Line under the name: "Founder" (Startup) or "Director, Precast Solutions" (Mentor). */
  subtitle: string;
  /** Startup only: the startup's name. */
  startupName?: string;
}

/** One entry in the bell panel. */
export interface PortalNotification {
  id: string;
  /** Filter group, e.g. "application", "mentoring" (Startup) or "sessions", "requests" (Mentor). */
  category: string;
  /** Material Symbols icon name. */
  icon: string;
  /** Tailwind classes that colour the round icon tile, e.g. "text-status-success bg-surface-container-low". */
  tone: string;
  title: string;
  body: string;
  /** When it happened (milliseconds since 1970, UTC). */
  at: number;
  /** Page opened by a click. */
  href: string;
  /** Already read when first loaded. */
  read?: boolean;
}

/** Everything the shell needs to know about the signed-in person. */
export type PortalSession =
  | { role: "startup"; user: PortalUser; access: StartupAccess; notifications: PortalNotification[] }
  | { role: "mentor"; user: PortalUser; access: MentorAccess; notifications: PortalNotification[] };

export type { Role };
