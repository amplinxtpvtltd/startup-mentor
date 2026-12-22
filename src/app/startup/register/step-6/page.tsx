import type { Metadata } from "next";
import { Step6Form } from "@/components/startup/register/Step6Form";

export const metadata: Metadata = { title: "Registration — Contact & consent" };

/** Registration step 6 of 7: Contact & consent (/startup/register/step-6, PRD S-07). */
export default function RegisterStep6Page() {
  // PRODUCTION: pass the founders from the saved step 2 and the saved step 6 draft; the demo reads both in the browser.
  return <Step6Form serverFounders={null} serverDraft={null} />;
}
