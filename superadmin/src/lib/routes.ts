/**
 * Every page address in the Superadmin panel, in one place.
 *
 * Why: pages and links never type an address by hand (and never `.html`), so a
 * renamed page is changed here once. Each entry names the prototype file it
 * replaces (`code/superadmin/<file>.html`, read-only reference).
 *
 * Tabs that the prototype kept in the address hash (`#approve`) are kept in the
 * query string here (`?tab=approve`), so the server page can read them and a
 * refresh or shared link opens the same tab.
 */

import type { OnboardingDocKind } from "@/lib/applications/types";

/** Builds `path?tab=value` (or just `path` when no tab is given). */
function withTab(path: string, tab?: string): string {
  return tab ? `${path}?tab=${encodeURIComponent(tab)}` : path;
}

/** Puts an id into a path safely (ids come from the server; encode anyway). */
const seg = (id: string) => encodeURIComponent(id);

/** Sign-in and system pages (no panel frame). */
export const authRoutes = {
  login: "/login", //                       login.html
  verifyLogin: "/login/verify", //          login-otp.html (two-step: OTP after password)
  forgotPassword: "/forgot-password", //    forgot-password.html
  resetPassword: "/reset-password", //      reset-password.html (opened from the emailed link)
  acceptInvite: "/accept-invite", //        accept-invite.html (team member sets a password)
  sessionExpired: "/session-expired", //    session-expired.html
  noAccess: "/no-access", //                no-access.html
  offline: "/offline", //                   offline.html
} as const;

/** Logged-in pages (inside the panel frame: sidebar, header, bell). */
export const adminRoutes = {
  dashboard: "/dashboard", //                                     dashboard.html
  users: "/users", //                                             users.html
  mentors: (tab?: "invite" | "approve" | "association") => withTab("/mentors", tab), // mentors.html
  addMentor: "/mentors/new", //                                   add-mentor.html
  mentorReview: (id: string) => `/mentors/review/${seg(id)}`, //   mentor-review.html?id=
  association: (id: string) => `/mentors/association/${seg(id)}`, // association-detail.html?id=
  mentorDocument: (docId: string, download = false) => `/mentors/documents/${seg(docId)}${download ? "?download=1" : ""}`, // signed NDA / MoA
  requests: (tab?: string) => withTab("/requests", tab), //        requests.html
  request: (id: string) => `/requests/${seg(id)}`, //              request-detail.html?id=
  cohorts: "/cohorts", //                                         cohorts.html
  applications: (tab?: string) => withTab("/applications", tab), // applications.html
  application: (id: string) => `/applications/${seg(id)}`, //      application-detail.html?id=
  verifyDocs: (id: string) => `/applications/onboarding/${seg(id)}`, // verify-docs.html?id=
  // Document links (route handlers, no prototype page): each checks the role, asks the server for a
  // short-lived signed Storage URL and redirects there, so no file address is kept in the page.
  // `download` adds `?download=1` (save the file instead of opening it).
  applicationDocument: (id: string, docId: string, download = false) =>
    `/applications/${seg(id)}/documents/${seg(docId)}${download ? "?download=1" : ""}`,
  onboardingDocument: (id: string, kind: OnboardingDocKind, download = false) =>
    `/applications/onboarding/${seg(id)}/documents/${seg(kind)}${download ? "?download=1" : ""}`,
  profileEdit: (id: string) => `/applications/profile-edits/${seg(id)}`, // profile-edit-detail.html?id=
  monitoring: (tab?: string) => withTab("/monitoring", tab), //    monitoring.html
  mentorMonitoring: (id: string) => `/monitoring/mentors/${seg(id)}`, // mentor-detail.html?id=
  bootCamp: "/boot-camp", //                                      boot-camp.html
  bootCampAttendance: (id: string) => `/boot-camp/${seg(id)}/attendance`, // boot-camp-attendance.html?id=
  investorConnect: "/investor-connect", //                        investor-connect.html
  sops: "/sops", //                                               sops.html
  support: "/support", //                                         support.html
  supportMessage: (id: string) => `/support/${seg(id)}`, //        support-detail.html?id=
  reports: (tab?: "reports" | "team" | "audit") => withTab("/reports-settings", tab), // reports-settings.html
} as const;
