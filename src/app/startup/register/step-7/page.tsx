import type { Metadata } from "next";
import { Step7Form } from "@/components/startup/register/Step7Form";
import { getRegistrationDrafts } from "@/lib/startup/registration";

export const metadata: Metadata = { title: "Registration — Review & submit" };

/** Registration step 7 of 7: Review & submit (/startup/register/step-7, PRD S-07). */
export default async function RegisterStep7Page() {
  // The saved drafts come from the server, so the founder can resume where they stopped.
  const drafts = await getRegistrationDrafts();
  return <Step7Form serverDrafts={drafts} />;
}
