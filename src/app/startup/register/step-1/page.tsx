import type { Metadata } from "next";
import { Step1Form } from "@/components/startup/register/Step1Form";

export const metadata: Metadata = { title: "Registration — Basic details" };

/** Registration step 1 of 7: Basic details (/startup/register/step-1, PRD S-07). */
export default function RegisterStep1Page() {
  // The current year makes the "Founded year" list. It is read on the server so server and browser agree.
  const currentYear = new Date().getUTCFullYear();
  // PRODUCTION: pass the founder's saved draft here (`getRegistrationDraft(1)`); the demo reads it in the browser.
  return <Step1Form currentYear={currentYear} serverDraft={null} />;
}
