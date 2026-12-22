import type { Metadata } from "next";
import { Step7Form } from "@/components/startup/register/Step7Form";

export const metadata: Metadata = { title: "Registration — Review & submit" };

/** Registration step 7 of 7: Review & submit (/startup/register/step-7, PRD S-07). */
export default function RegisterStep7Page() {
  // PRODUCTION: pass the six saved steps from the server; the demo reads them in the browser.
  return <Step7Form serverDrafts={null} />;
}
