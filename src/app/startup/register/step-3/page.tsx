import type { Metadata } from "next";
import { Step3Form } from "@/components/startup/register/Step3Form";
import { getRegistration } from "@/lib/startup/registration.data";

export const metadata: Metadata = { title: "Registration — Category & stage" };

/** Registration step 3 of 7: Category & stage (/startup/register/step-3, PRD S-07). */
export default async function RegisterStep3Page() {
  // The saved drafts come from the server, so the founder can resume where they stopped.
  const { drafts } = await getRegistration();
  return <Step3Form serverDraft={drafts.step3} />;
}
