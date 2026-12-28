import type { Metadata } from "next";
import { Step6Form } from "@/components/startup/register/Step6Form";
import { getRegistrationDrafts } from "@/lib/startup/registration";

export const metadata: Metadata = { title: "Registration — Contact & consent" };

/** Registration step 6 of 7: Contact & consent (/startup/register/step-6, PRD S-07). */
export default async function RegisterStep6Page() {
  // The saved drafts come from the server, so the founder can resume where they stopped.
  const drafts = await getRegistrationDrafts();
  return <Step6Form serverFounders={drafts?.step2.founders ?? null} serverDraft={drafts?.step6 ?? null} />;
}
