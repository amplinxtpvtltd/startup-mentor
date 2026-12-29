import type { Metadata } from "next";
import { Step1Form } from "@/components/startup/register/Step1Form";
import { getRegistration } from "@/lib/startup/registration.data";

export const metadata: Metadata = { title: "Registration — Basic details" };

/** Registration step 1 of 7: Basic details (/startup/register/step-1, PRD S-07). */
export default async function RegisterStep1Page() {
  // The saved drafts come from the server, so the founder can resume where they stopped.
  const { drafts, photoUrls } = await getRegistration();
  // The current year makes the "Founded year" list. It is read on the server so server and browser agree.
  const currentYear = new Date().getUTCFullYear();
  return <Step1Form currentYear={currentYear} serverDraft={drafts.step1} logoUrl={photoUrls[drafts.step1.logoPath]} />;
}
