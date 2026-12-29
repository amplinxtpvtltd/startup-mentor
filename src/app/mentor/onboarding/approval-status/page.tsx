import type { Metadata } from "next";
import { ApprovalStatusScreen } from "@/components/mentor/onboarding/ApprovalStatusScreen";
import { getApprovalStatus } from "@/lib/mentor/approval.data";
import { requireApprovalPage } from "@/lib/mentor/guard";
import { getOnboardingAccount } from "@/lib/mentor/onboarding.data";

export const metadata: Metadata = { title: "Approval status" };

/**
 * Approval status (/mentor/onboarding/approval-status, Mentor PRD M-15).
 * The state comes from the database; an active mentor is sent straight to the dashboard.
 */
export default async function ApprovalStatusPage() {
  await requireApprovalPage();
  const [data, account] = await Promise.all([getApprovalStatus(), getOnboardingAccount()]);
  return <ApprovalStatusScreen data={data} account={account} />;
}
