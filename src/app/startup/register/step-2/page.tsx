import type { Metadata } from "next";
import { Step2Form } from "@/components/startup/register/Step2Form";
import { getVerifiedAccount } from "@/lib/startup/registration";

export const metadata: Metadata = { title: "Registration — Founders & team" };

/** Registration step 2 of 7: Founders & team (/startup/register/step-2, PRD S-07). */
export default async function RegisterStep2Page() {
  // Founder 1's email and mobile come from the verified signup (the server session), never from the page address.
  const account = await getVerifiedAccount();
  return <Step2Form account={account} serverDraft={null} />;
}
