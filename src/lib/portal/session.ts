/**
 * Loads the signed-in person for a portal layout (server side).
 *
 * Steps:
 *  1. Read the signed-in user from the Supabase Auth cookie (`getUser` asks the Auth server,
 *     so a forged or expired cookie is rejected).
 *  2. Read their role from `profiles` (always current; the token can be up to an hour old).
 *     Not signed in, suspended, or an AmpliNxt team account: back to this portal's login page.
 *     Signed in to the OTHER portal: sent to their own dashboard.
 *  3. Load the access state (`startups` / `mentors`) and the person's latest `notifications`.
 *     The access state is set by AmpliNxt on the server; the browser never decides it
 *     (Startup PRD section 2.2, Mentor PRD section 2.3).
 *     Startup still registering: sent to the registration wizard.
 *     Mentor not yet active: sent to the onboarding / approval screens.
 *
 * Every query runs as the signed-in person, so RLS returns only their own rows.
 */
import { cache } from "react";
import { redirect } from "next/navigation";
import { dashboardPath, loginPath } from "@/lib/auth/routes";
import { isRole, type Role } from "@/lib/auth/role";
import { createClient } from "@/lib/supabase/server";
import { mentorRoutes, startupRoutes } from "./routes";
import type { PortalNotification, PortalSession, PortalUser, StartupAccess } from "./types";

/** How many bell entries are loaded with the page. */
const NOTIFICATION_LIMIT = 50;

/**
 * The bell shows a coloured icon tile. The database stores the icon name but not the colour,
 * so every entry gets the same neutral tile (and "notifications" when no icon was saved).
 */
const DEFAULT_TONE = "text-primary-container bg-surface-container-low";
const DEFAULT_ICON = "notifications";

/** `cache`: the layout and the page of one request share a single load. */
export const getPortalSession = cache(async (role: Role): Promise<PortalSession> => {
  const supabase = await createClient();

  // 1. Who is signed in?
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(role));

  // 2. Their role and name, from their own profile row.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, status, full_name, email")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) throw profileError; // the error page shows "Something went wrong"

  if (!profile || profile.status !== "active" || !isRole(profile.role)) redirect(loginPath(role));
  if (profile.role !== role) redirect(dashboardPath(profile.role));

  // 3. Bell notifications, newest first.
  const notifications = await loadNotifications(supabase, user.id, dashboardPath(role));

  if (role === "startup") {
    const { data: startup, error } = await supabase
      .from("startups")
      .select("id, name, access_state")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (error) throw error;

    // No startup row yet, or the application is not submitted: finish the wizard first.
    if (!startup || startup.access_state === "REGISTERING") redirect(startupRoutes.register);

    // Line under the name: the account holder's role in the team ("Founder & CEO"), else "Founder".
    const { data: holder } = await supabase
      .from("startup_team")
      .select("role")
      .eq("startup_id", startup.id)
      .eq("is_account_holder", true)
      .maybeSingle();

    return {
      role: "startup",
      user: buildUser(profile.full_name, profile.email, holder?.role ?? "Founder", startup.name ?? undefined),
      access: toStartupAccess(startup.access_state),
      notifications,
    };
  }

  // Mentor
  const { data: mentor, error } = await supabase
    .from("mentors")
    .select("status, designation, organisation")
    .eq("profile_id", user.id)
    .maybeSingle();
  if (error) throw error;

  // Not active yet: the joining screens decide what to show (Mentor PRD section 2.3).
  if (!mentor || mentor.status === "onboarding") redirect(mentorRoutes.onboarding);
  if (["pending_approval", "changes_requested", "not_approved"].includes(mentor.status)) redirect(mentorRoutes.approvalStatus);
  // Blocked by AmpliNxt: no portal access.
  if (mentor.status === "blocked") redirect(loginPath("mentor"));

  const subtitle = [mentor.designation, mentor.organisation].filter(Boolean).join(", ") || "Mentor";
  return {
    role: "mentor",
    user: buildUser(profile.full_name, profile.email, subtitle),
    access: mentor.status === "association_ended" ? "ended" : "active",
    notifications,
  };
});

/** For pages open only in some access states (e.g. Boot Camp): everyone else goes to the dashboard. */
export async function requireStartupAccess(allowed: StartupAccess[]): Promise<void> {
  const session = await getPortalSession("startup");
  if (session.role !== "startup" || !allowed.includes(session.access)) redirect(dashboardPath("startup"));
}

/** Reads the person's newest notifications (RLS: only their own) in the shape the bell uses. */
async function loadNotifications(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  fallbackHref: string,
): Promise<PortalNotification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, category, icon, title, body, href, read_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(NOTIFICATION_LIMIT);
  if (error) throw error;

  return (data ?? []).map((n) => ({
    id: n.id,
    category: n.category,
    icon: n.icon ?? DEFAULT_ICON,
    tone: DEFAULT_TONE,
    title: n.title,
    body: n.body,
    at: Date.parse(n.created_at),
    // The database only allows in-app links ("/..."); fall back to the dashboard when empty.
    href: n.href ?? fallbackHref,
    read: n.read_at !== null,
  }));
}

/** Name parts for the header: "Priya Sharma" -> first name "Priya", initials "PS". */
function buildUser(fullName: string, email: string, subtitle: string, startupName?: string): PortalUser {
  const parts = fullName.trim().split(/\s+/);
  const initials = (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "");
  return {
    fullName,
    firstName: parts[0] ?? fullName,
    initials: initials.toUpperCase(),
    email,
    subtitle,
    startupName,
  };
}

/**
 * Checks the database access state. An unknown value gets the state that opens the least.
 */
function toStartupAccess(state: string): StartupAccess {
  switch (state) {
    case "SUBMITTED":
    case "UNDER_REVIEW":
    case "SHORTLISTED":
    case "WAITLISTED":
    case "NOT_SELECTED":
    case "SELECTED":
    case "ONBOARDED":
      return state;
    default:
      return "UNDER_REVIEW";
  }
}
