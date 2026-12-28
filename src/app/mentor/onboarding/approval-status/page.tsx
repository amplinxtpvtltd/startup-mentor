import type { Metadata } from "next";
import { ApprovalStatusScreen } from "@/components/mentor/onboarding/ApprovalStatusScreen";
import { getApprovalStatus } from "@/lib/mentor/approval";
import { getOnboardingAccount } from "@/lib/mentor/onboarding";

export const metadata: Metadata = { title: "Approval status" };

/**
 * Approval status (/mentor/onboarding/approval-status, Mentor PRD M-15).
 * PRODUCTION: the server decides the state; an active mentor is sent straight to the dashboard.
 */
export default async function ApprovalStatusPage() {
  const [data, account] = await Promise.all([getApprovalStatus(), getOnboardingAccount()]);
  return <ApprovalStatusScreen data={data} account={account} />;
}
