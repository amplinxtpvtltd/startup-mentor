/**
 * Investor Connect form rules, shared by the browser and the server actions (pure functions).
 * The browser check is for fast feedback only; the server action and the database repeat them.
 */
import { isValidEmail, isValidName } from "@/lib/validation";

export const NAME_MAX = 80;
export const FIRM_MAX = 80;
export const EMAIL_MAX = 120;
/** Most startups that can be shared in one go (bounds the request). */
export const SHARE_MAX = 200;

export interface AddInvestorInput {
  name: string;
  firm: string;
  email: string;
}

export type AddInvestorField = keyof AddInvestorInput;

/**
 * Add investor (23a): all three required · name and firm 2–80 characters · email shaped like name@domain.tld.
 * `knownEmails` (lower case) lets the browser refuse an email already on the list; the server's
 * unique rule is the real check.
 */
export function checkAddInvestor(input: AddInvestorInput, knownEmails: ReadonlySet<string> = new Set()): Partial<Record<AddInvestorField, string>> {
  const errors: Partial<Record<AddInvestorField, string>> = {};
  const name = input.name.trim();
  const firm = input.firm.trim();
  const email = input.email.trim();
  if (!name) errors.name = "Enter a name.";
  else if (!isValidName(name)) errors.name = `Enter a name of 2 to ${NAME_MAX} characters.`;
  if (!firm) errors.firm = "Enter a firm.";
  else if (firm.length < 2 || firm.length > FIRM_MAX) errors.firm = `Enter a firm of 2 to ${FIRM_MAX} characters.`;
  if (!isValidEmail(email) || email.length > EMAIL_MAX) errors.email = "Enter a valid email address.";
  else if (knownEmails.has(email.toLowerCase())) errors.email = "This email is already on the list.";
  return errors;
}
