import type { Metadata } from "next";
import { InvestorConnectScreen } from "@/components/startup/investors/InvestorConnectScreen";
import { requireStartupAccess } from "@/lib/portal/session";
import { getInvestorConnect } from "@/lib/startup/investors.data";

export const metadata: Metadata = { title: "Investor Connect" };

/**
 * Investor Connect (/startup/investor-connect, PRD S-16): visibility choices and the meetings
 * AmpliNxt arranged. Only for ONBOARDED startups; others go to their dashboard.
 */
export default async function InvestorConnectPage() {
  await requireStartupAccess(["ONBOARDED"]);
  const data = await getInvestorConnect();
  return <InvestorConnectScreen data={data} />;
}
