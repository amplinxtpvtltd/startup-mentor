/**
 * Helpers that hide part of a person's email or phone number on screen.
 * The OTP screens show "sent to m***@company.com" so a shoulder-surfer
 * (or someone who typed a wrong address) learns as little as possible.
 */

/** "priya.sharma@example.com" becomes "p***@example.com". */
export function maskEmail(email: string): string {
  const [name = "", domain = ""] = email.split("@");
  return `${name.charAt(0)}***@${domain}`;
}

/** ("+91", "9876543210") becomes "+91 98*** **210": first 2 and last 3 digits stay visible. */
export function maskPhone(countryCode: string, phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length <= 5) return `${countryCode} ${"*".repeat(digits.length)}`;
  const masked = `${digits.slice(0, 2)}${"*".repeat(digits.length - 5)}${digits.slice(-3)}`;
  return `${countryCode} ${masked.slice(0, 5)} ${masked.slice(5)}`;
}

/** Seconds to "0:30" for the resend countdown. */
export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}
