import type { Metadata } from "next";
import { InvestorConnectScreen } from "@/components/startup/investors/InvestorConnectScreen";
import { getInvestorConnect } from "@/lib/startup/investors";

export const metadata: Metadata = { title: "Investor Connect" };

/**
 * Investor Connect (/startup/investor-connect, PRD S-16): visibility choices and the meetings
 * AmpliNxt arranged. PRODUCTION: redirect to the dashboard when the startup is not ONBOARDED.
 */
export default async function InvestorConnectPage() {
  const data = await getInvestorConnect();
  return <InvestorConnectScreen data={data} />;
}
