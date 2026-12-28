import type { Metadata } from "next";
import { Step5Form } from "@/components/startup/register/Step5Form";
import { getRegistrationDrafts } from "@/lib/startup/registration";

export const metadata: Metadata = { title: "Registration — Documents" };

/** Registration step 5 of 7: Documents (/startup/register/step-5, PRD S-07). */
export default async function RegisterStep5Page() {
  // The saved drafts come from the server, so the founder can resume where they stopped.
  const drafts = await getRegistrationDrafts();
  return <Step5Form serverDraft={drafts?.step5 ?? null} />;
}
