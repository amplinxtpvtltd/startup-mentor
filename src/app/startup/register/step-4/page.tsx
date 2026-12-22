import type { Metadata } from "next";
import { Step4Form } from "@/components/startup/register/Step4Form";

export const metadata: Metadata = { title: "Registration — Business profile" };

/** Registration step 4 of 7: Business profile (/startup/register/step-4, PRD S-07). */
export default function RegisterStep4Page() {
  // PRODUCTION: pass the founder's saved draft (`getRegistrationDraft(4)`); the demo reads it in the browser.
  return <Step4Form serverDraft={null} />;
}
