import type { Metadata } from "next";
import { SubmissionSuccess } from "@/components/startup/register/SubmissionSuccess";
import { getVerifiedAccount } from "@/lib/startup/registration";

export const metadata: Metadata = { title: "Application submitted" };

/** Screen S-08: shown after Submit (/startup/register/success). */
export default async function SubmissionSuccessPage() {
  // PRODUCTION: the e-mail the receipt was sent to, from the server session.
  const account = await getVerifiedAccount();
  return <SubmissionSuccess accountEmail={account.email} />;
}
