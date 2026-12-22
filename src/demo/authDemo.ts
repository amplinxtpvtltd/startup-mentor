/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake sample data for the auth screens, copied from the prototype so every
 * screen opens prefilled and looks real for design reviews.
 * Everything here is invented: example.com emails, fictional people, a fake
 * phone number. None of it is a real account.
 *
 * To remove: delete the whole `src/demo` folder, then remove the lines tagged
 * "PROTOTYPE ONLY – remove before release" (search for that text).
 */
import type { Role } from "@/lib/auth/role";
import type { GoogleProfile } from "@/lib/auth/types";

/** The two fake accounts you can log in with. Same password for both. */
export const DEMO_ACCOUNTS: Record<Role, { name: string; email: string; password: string }> = {
  startup: { name: "Priya Sharma", email: "priya.sharma@example.com", password: "Demo@2026" },
  mentor: { name: "Anil Mehta", email: "anil.mehta@example.com", password: "Demo@2026" },
};

/** Typing this email on a signup form shows the "already registered" message. */
export const DEMO_TAKEN_EMAIL = "taken@example.com";

/** Fake phone used to prefill forms and to show the masked number on the phone-code screen. */
export const DEMO_PHONE = { countryCode: "+91", phone: "98765 43210" };

/** The correct code for each code screen (a real server never exposes this). */
export const DEMO_OTP_CODES = {
  email: "842619",
  phone: "593841",
  login: "729104",
  reset: "381527",
} as const;

/** Password used on the "set new password" step of Forgot password. */
export const DEMO_NEW_PASSWORD = "NewDemo@2026";

/** What Google would return for each role (used on "Complete signup"). */
export const DEMO_GOOGLE_PROFILES: Record<Role, GoogleProfile> = {
  startup: { name: "Priya Sharma", email: "priya.sharma@example.com", isWorkspace: false },
  mentor: {
    name: "Anil Mehta",
    email: "anil.mehta@example.com",
    isWorkspace: true,
    organisation: "Example Precast Pvt Ltd",
  },
};

/** Prefilled values for the login form. */
export function demoLoginDefaults(role: Role) {
  const account = DEMO_ACCOUNTS[role];
  return { email: account.email, password: account.password };
}

/** Prefilled values for the email signup form. */
export function demoSignupDefaults(role: Role) {
  const account = DEMO_ACCOUNTS[role];
  return {
    fullName: account.name,
    email: account.email,
    emailType: role === "mentor" ? ("company" as const) : undefined,
    organisation: role === "mentor" ? DEMO_GOOGLE_PROFILES.mentor.organisation ?? "" : "",
    countryCode: DEMO_PHONE.countryCode,
    phone: DEMO_PHONE.phone,
    password: account.password,
    acceptedTerms: true,
  };
}

/** Prefilled phone and consent for "Complete signup" (the name and email come from the Google profile). */
export function demoCompleteSignupDefaults() {
  return { countryCode: DEMO_PHONE.countryCode, phone: DEMO_PHONE.phone, acceptedTerms: true };
}
