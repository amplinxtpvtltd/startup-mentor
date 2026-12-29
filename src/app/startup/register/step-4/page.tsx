import type { Metadata } from "next";
import { Step4Form } from "@/components/startup/register/Step4Form";
import { getRegistration } from "@/lib/startup/registration.data";

export const metadata: Metadata = { title: "Registration — Business profile" };

/** Registration step 4 of 7: Business profile (/startup/register/step-4, PRD S-07). */
export default async function RegisterStep4Page() {
  // The saved drafts come from the server, so the founder can resume where they stopped.
  const { drafts } = await getRegistration();
  return <Step4Form serverDraft={drafts.step4} />;
}
