import type { Metadata } from "next";
import { ApprovalStatusScreen } from "@/components/mentor/onboarding/ApprovalStatusScreen";
import { getApprovalStatus } from "@/lib/mentor/approval";
import { getOnboardingAccount } from "@/lib/mentor/onboarding";

export const metadata: Metadata = { title: "Approval status" };

/**
 * Approval status (/mentor/onboarding/approval-status, Mentor PRD M-15).
 * PRODUCTION: the server decides the state; an active mentor is sent straight to the dashboard.
 * `?state=pending|changes|rejected|approved` is the prototype's switch: PROTOTYPE ONLY – remove before release.
 */
export default async function ApprovalStatusPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const { state } = await searchParams;
  const [data, account] = await Promise.all([getApprovalStatus(state), getOnboardingAccount()]);
  return <ApprovalStatusScreen data={data} account={account} />;
}
