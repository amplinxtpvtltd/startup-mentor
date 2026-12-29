import type { Metadata } from "next";
import { Step2Form } from "@/components/startup/register/Step2Form";
import { getRegistration } from "@/lib/startup/registration.data";

export const metadata: Metadata = { title: "Registration — Founders & team" };

/** Registration step 2 of 7: Founders & team (/startup/register/step-2, PRD S-07). */
export default async function RegisterStep2Page() {
  // The saved draft comes from the server, so the founder can resume where they stopped.
  const { account, drafts, photoUrls } = await getRegistration(); // `account`: the email and mobile of the signup
  return <Step2Form account={account} serverDraft={drafts.step2} photoUrls={photoUrls} />;
}
