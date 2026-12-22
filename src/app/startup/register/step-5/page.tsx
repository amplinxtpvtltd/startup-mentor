import type { Metadata } from "next";
import { Step5Form } from "@/components/startup/register/Step5Form";

export const metadata: Metadata = { title: "Registration — Documents" };

/** Registration step 5 of 7: Documents (/startup/register/step-5, PRD S-07). */
export default function RegisterStep5Page() {
  // PRODUCTION: pass the founder's saved draft (`getRegistrationDraft(5)`); the demo reads it in the browser.
  return <Step5Form serverDraft={null} />;
}
