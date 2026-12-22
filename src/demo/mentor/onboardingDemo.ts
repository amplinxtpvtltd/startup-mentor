/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake onboarding data for the Mentor wizard (ported from code/mentor/onboarding-step-*.html) and the browser
 * storage that stands in for the server: "aeco.mentor.onboarding.<step>". The Profile page starts from these drafts.
 * Production keeps drafts on the server.
 */
import type { MentorStep1Draft, MentorStep2Draft, MentorStep3Draft, OnboardingAccount } from "@/lib/mentor/onboarding";
import { readStored, writeStored } from "@/lib/storage";

export const onboardingKey = (key: string) => `mentor.onboarding.${key}`;

export function demoSaveDraft(key: string, data: unknown): void {
  writeStored(onboardingKey(key), data);
}

export const demoAccount = (): OnboardingAccount => ({ fullName: "Anil Mehta", phone: "+91 98765 43210", email: "anil.mehta@example.com", organisation: "Precast Solutions" });

export const DEMO_STEP1: MentorStep1Draft = { fullName: "Anil Mehta", city: "Pune", state: "Maharashtra", linkedin: "https://www.linkedin.com/in/example-anil" };

export const DEMO_STEP2: MentorStep2Draft = {
  designation: "Director",
  organisation: "Precast Solutions",
  experience: "15-20",
  bio: "18 years in precast construction and site operations. I help early teams plan pilots with builders and set up safe, repeatable site processes.",
};

export const DEMO_STEP3: MentorStep3Draft = {
  domains: ["modular-prefab", "ai-site-inspection", "safety-telematics"],
  otherDomains: [],
  skills: ["Go-to-market", "Pilot projects", "Operations", "Pricing"],
  stages: ["mvp", "early-revenue"],
};

/** Demo uploads for step 7 (screen 14): only name and size are kept, never the file. */
export const DEMO_STEP7 = { nda: { name: "signed-nda.pdf", size: 1.2 * 1048576 }, moa: { name: "signed-moa.pdf", size: 1.4 * 1048576 } };

/** Remembers when the onboarding was submitted, for the approval status page. */
export const SUBMITTED_KEY = "mentor.onboarding.submitted";
export function demoSubmit(): void {
  writeStored(SUBMITTED_KEY, { at: Date.now() });
}

/** Clears one signed copy in the saved step 7 draft, so the uploader opens empty. */
export function demoClearSignedCopy(doc: "nda" | "moa"): void {
  const saved = readStored<Record<string, unknown> | null>(onboardingKey("step7"), null) ?? { ...DEMO_STEP7 };
  writeStored(onboardingKey("step7"), { ...saved, [doc]: null });
}
