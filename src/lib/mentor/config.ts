/**
 * Settings of the Mentor portal that come from the environment, never typed into pages.
 *
 * NEXT_PUBLIC_MENTOR_SUPPORT_EMAIL: the address mentors write to with questions about an assignment.
 * It is public on purpose (it appears in a mail link), so it is safe in a NEXT_PUBLIC_ variable.
 */
export const MENTOR_SUPPORT_EMAIL = process.env.NEXT_PUBLIC_MENTOR_SUPPORT_EMAIL ?? ""; // empty until the environment variable is set (no fallback address)
