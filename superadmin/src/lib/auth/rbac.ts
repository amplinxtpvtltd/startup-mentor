/**
 * Role-based access (RBAC) for the Superadmin panel — Superadmin PRD §4.2, System Design §3.
 *
 * IMPORTANT: this map decides what the screen SHOWS (menu items, buttons) and lets
 * server pages refuse early. It is NOT the security boundary on its own: the database
 * (Row Level Security + database functions) refuses the same actions for the same
 * roles, so a hidden button that is called anyway still fails (System Design §1, §6).
 * Keep this file and the RLS policies in step.
 *
 * Least privilege: anything the PRD marks "to confirm" is DENIED until confirmed
 * (Reviewer on Requests = PRD open question 4).
 */

/** The three AmpliNxt team roles (`profiles.role` in the database). */
export type AdminRole = "super_admin" | "reviewer" | "viewer";

/** What people read on screen for each role. */
export const ROLE_LABEL: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  reviewer: "Reviewer",
  viewer: "Viewer",
};

/** One id per menu section (sidebar item). Sub-pages belong to the section of their menu item. */
export type Section =
  | "dashboard"
  | "users"
  | "requests"
  | "cohorts"
  | "applications"
  | "monitoring"
  | "bootcamp"
  | "investors"
  | "sops"
  | "support"
  | "reports";

/** "view" = may open the section; "edit" = may change data in it (decide, create, send...). */
export type Access = "none" | "view" | "edit";

/**
 * The PRD §4.2 table. Mentors are managed from Users (decided 16 Dec 2026), so the
 * PRD's Mentors row is the Users row here. Team and roles + Audit log live inside
 * Reports & Settings and are Super Admin only (see `canSeeTeamAndAudit`).
 */
const ACCESS: Record<AdminRole, Record<Section, Access>> = {
  super_admin: {
    dashboard: "edit",
    users: "edit",
    requests: "edit",
    cohorts: "edit",
    applications: "edit",
    monitoring: "edit",
    bootcamp: "edit",
    investors: "edit",
    sops: "edit",
    support: "edit",
    reports: "edit",
  },
  reviewer: {
    dashboard: "view",
    users: "edit", // mentors: invite, approve, association
    requests: "none", // PRD open question 4: denied until confirmed
    cohorts: "none",
    applications: "edit", // incl. onboarding and profile edits
    monitoring: "none",
    bootcamp: "none",
    investors: "none",
    sops: "none",
    support: "none",
    reports: "none",
  },
  viewer: {
    dashboard: "view",
    users: "none",
    requests: "none",
    cohorts: "none",
    applications: "none",
    monitoring: "none",
    bootcamp: "none",
    investors: "none",
    sops: "none",
    support: "none",
    reports: "view", // read-only reports; export is PRD open question (denied until confirmed)
  },
};

/** True when the role may open the section at all. */
export function canView(role: AdminRole, section: Section): boolean {
  return ACCESS[role][section] !== "none";
}

/** True when the role may change data in the section (show action buttons). */
export function canEdit(role: AdminRole, section: Section): boolean {
  return ACCESS[role][section] === "edit";
}

/** Team and roles + Audit log tabs (inside Reports & Settings): Super Admin only. */
export function canSeeTeamAndAudit(role: AdminRole): boolean {
  return role === "super_admin";
}

/** Narrows an unknown value (for example a JWT claim) to an admin role, or null. */
export function asAdminRole(value: unknown): AdminRole | null {
  return value === "super_admin" || value === "reviewer" || value === "viewer" ? value : null;
}
