import { FUNDING } from "@/lib/startup/options";
import { REGISTRATION_DOCS, type RegistrationDrafts } from "@/lib/startup/registration";
import { safeHttpsUrl } from "@/lib/safeUrl";

/**
 * Pure checks for the Review & submit screen (Startup PRD S-07).
 * They only decide what to SHOW. The server runs the same checks again on submit.
 */

/** Founders that have a name (empty rows are ignored everywhere). */
export const namedFounders = (drafts: RegistrationDrafts) => drafts.step2.founders.filter((f) => f.name.trim());

/** For every step with missing mandatory data: the labels of what is missing. Steps that are fine are absent. */
export function findMissing(drafts: RegistrationDrafts): Record<number, string[]> {
  const { step1, step2, step3, step4, step5, step6 } = drafts;
  const founders = namedFounders(drafts);
  const checks: Array<[number, Array<[string, unknown]>]> = [
    [1, [["Startup name", step1.startupName.trim()], ["Founded year", step1.foundedYear.trim()], ["HQ city", step1.hqCity.trim()], ["State", step1.hqState.trim()], ["Website", safeHttpsUrl(step1.website)]]],
    [
      2,
      [
        ["At least one founder", founders.length > 0],
        // Every founder needs a role, an email and a 10-digit mobile so AmpliNxt can reach the chosen contact.
        ["Founder role, email and mobile", founders.length > 0 && founders.every((f) => f.role.trim() && /.+@.+\..+/.test(f.email.trim()) && f.phone.replace(/\D/g, "").length === 10)],
        ["Team size", step2.teamSize.trim()],
      ],
    ],
    [3, [["Category", step3.category.trim()], ["Innovation domain", step3.domains.length > 0], ["Stage", step3.stage.trim()], ["Funding stage", step3.funding in FUNDING]]],
    [4, [["Problem", step4.problem.trim()], ["Solution", step4.solution.trim()], ["Target audience", step4.customer.trim()], ["Business model", step4.model.trim()], ["Traction", step4.traction.trim()]]],
    [5, REGISTRATION_DOCS.filter((d) => d.required).map((d): [string, unknown] => [d.label, !!step5[d.id]])],
    [6, [["Primary contact", step6.contactPerson !== ""], ["Consent to share profile with mentors", step6.consentShare]]],
  ];
  const missing: Record<number, string[]> = {};
  for (const [step, items] of checks) {
    const labels = items.filter(([, ok]) => !ok).map(([label]) => label);
    if (labels.length) missing[step] = labels;
  }
  return missing;
}

/** "150000000" becomes "₹15,00,00,000 (≈ ₹15 crore)". Empty when there is no number. */
export function rupeesLabel(digits: string): string {
  const n = Number(digits.replace(/\D/g, ""));
  if (!n) return "";
  const words =
    n >= 1e7 ? ` (≈ ₹${(n / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 2 })} crore)` : n >= 1e5 ? ` (≈ ₹${(n / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 2 })} lakh)` : "";
  return `₹${n.toLocaleString("en-IN")}${words}`;
}

/** "Priya Sharma" becomes "PS". */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  return first && last ? (first.charAt(0) + (parts.length > 1 ? last.charAt(0) : "")).toUpperCase() : "?";
}
