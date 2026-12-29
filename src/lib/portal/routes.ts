/**
 * Page addresses of the logged-in Startup and Mentor portals, in one place.
 * Pages and menus never type an address by hand, so a rename is a one-line change.
 *
 * Auth screens (login, signup, code checks) are in `@/lib/auth/routes`.
 * Detail pages take their id in the path (`/startup/mentors/rahul-desai`).
 * Filters and tabs use the query string (`/mentor/sessions?tab=past`).
 */

export const startupRoutes = {
  // Before the application is submitted (registration wizard, PRD S-07 / S-08)
  register: "/startup/register", // opens the first unfinished step
  registerStep: (step: number) => `/startup/register/step-${step}`,
  registerSuccess: "/startup/register/success",
  // Logged-in portal (PRD S-09 to S-18)
  dashboard: "/startup/dashboard",
  application: "/startup/application",
  onboarding: "/startup/onboarding",
  bootCamp: "/startup/boot-camp",
  mentors: "/startup/mentors",
  mentor: (id: string) => `/startup/mentors/${id}`,
  sessions: "/startup/sessions",
  investorConnect: "/startup/investor-connect",
  profile: "/startup/profile",
  profileEdit: "/startup/profile/edit",
} as const;

export const mentorRoutes = {
  // Joining (PRD M-06 to M-15)
  onboarding: "/mentor/onboarding", // opens the first unfinished step
  onboardingStep: (step: number) => `/mentor/onboarding/step-${step}`,
  approvalStatus: "/mentor/onboarding/approval-status",
  // Logged-in portal (PRD M-16 to M-29)
  dashboard: "/mentor/dashboard",
  requests: "/mentor/requests",
  request: (id: string) => `/mentor/requests/${id}`,
  sessions: "/mentor/sessions",
  sessionNotes: (id: string) => `/mentor/sessions/${id}/notes`,
  startups: "/mentor/startups",
  startup: (id: string) => `/mentor/startups/${id}`,
  profile: "/mentor/profile",
  notifications: "/mentor/notifications",
  associationEnded: "/mentor/association-ended",
} as const;
