import type { Metadata } from "next";
import { Step3Form } from "@/components/startup/register/Step3Form";

export const metadata: Metadata = { title: "Registration — Category & stage" };

/** Registration step 3 of 7: Category & stage (/startup/register/step-3, PRD S-07). */
export default function RegisterStep3Page() {
  // PRODUCTION: pass the founder's saved draft (`getRegistrationDraft(3)`); the demo reads it in the browser.
  return <Step3Form serverDraft={null} />;
}
