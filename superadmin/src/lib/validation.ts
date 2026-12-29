/**
 * Form checks used by the auth screens (PRD S-02, M-02, S-06).
 *
 * These checks only give people fast feedback in the browser.
 * They are NOT a security control: the server (Supabase Auth, database
 * constraints) repeats every check, because anyone can skip the browser code.
 */

/** Length of the one-time codes sent by email, SMS and WhatsApp. */
export const OTP_LENGTH = 6;
/** Wrong password or code attempts allowed before the admin lock (5 minutes, Superadmin PRD §2.2). The server counts them. */
export const OTP_MAX_ATTEMPTS = 5;
/** Seconds before "Resend code" becomes available (PRD S-03). */
export const OTP_RESEND_SECONDS = 30;

/** Country codes offered in the phone field. India is the default. */
export const COUNTRY_CODES = [
  { value: "+91", label: "🇮🇳 +91" },
  { value: "+971", label: "🇦🇪 +971" },
  { value: "+65", label: "🇸🇬 +65" },
  { value: "+44", label: "🇬🇧 +44" },
  { value: "+1", label: "🇺🇸 +1" },
] as const;
export const DEFAULT_COUNTRY_CODE = "+91";

/** Full name: 2 to 80 characters. */
export function isValidName(value: string): boolean {
  const length = value.trim().length;
  return length >= 2 && length <= 80;
}

/** Practical email check: one "@", a dot in the domain, no spaces, at most 254 characters. */
export function isValidEmail(value: string): boolean {
  const email = value.trim();
  return email.length > 0 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Phone number (digits only, spaces ignored).
 * India (+91): exactly 10 digits starting with 6 to 9. Other countries: 6 to 14 digits.
 */
export function isValidPhone(countryCode: string, input: string): boolean {
  const digits = input.replace(/\D/g, "");
  return countryCode === "+91" ? /^[6-9]\d{9}$/.test(digits) : /^\d{6,14}$/.test(digits);
}

/** Keeps only digits and spaces while the person types a phone number. */
export function cleanPhoneInput(input: string): string {
  return input.replace(/[^\d ]/g, "");
}

/**
 * Password score from 0 to 4: one point each for
 * 8+ characters, an uppercase letter, a number and a symbol.
 */
export function passwordScore(value: string): number {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[A-Z]/.test(value)) score += 1;
  if (/[0-9]/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  return score;
}

/** A password is accepted only when it meets all four rules (score 4) and is at most 128 characters. */
export function isStrongPassword(value: string): boolean {
  return passwordScore(value) === 4 && value.length <= 128;
}
