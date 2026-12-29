import type { Metadata } from "next";
import { SubmissionSuccess } from "@/components/startup/register/SubmissionSuccess";
import { getSubmissionReceipt } from "@/lib/startup/registration.data";

export const metadata: Metadata = { title: "Application submitted" };

/** Screen S-08: shown after Submit (/startup/register/success). */
export default async function SubmissionSuccessPage() {
  // The receipt (reference ID, submit time, e-mail) comes from the server.
  const receipt = await getSubmissionReceipt();
  return <SubmissionSuccess receipt={receipt} />;
}
