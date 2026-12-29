/**
 * Investor Connect (SA-17 / Screen 23, Superadmin PRD §6.7; prototype `investor-connect.html`).
 *
 * Server Component: checks the role, loads the page data from the API seam, prepares "3 days ago"
 * with one shared "now", and renders the client view: Intro requests (count + "Open Requests"),
 * Investors (+ Add investor pop-up 23a), Startups that opted in (+ Share startup profiles pop-up 23b).
 * Intro requests themselves are decided in Requests → Investor → Startup (PRD §3).
 */
import type { Metadata } from "next";
import { InvestorConnectView, type OptInRow } from "@/components/investors/InvestorConnectView";
import { canEdit, canView } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime, daysUntilIst } from "@/lib/datetime";
import { getInvestorConnect } from "@/lib/investors";

export const metadata: Metadata = { title: "Investor Connect" };

export default async function InvestorConnectPage() {
  const session = await requireSection("investors");
  const data = await getInvestorConnect();
  const now = currentTime();

  // "Opted in 3 days ago": IST calendar days before today (0 = today).
  const optIns: OptInRow[] = data.optIns.map((s) => ({
    id: s.id,
    name: s.name,
    domain: s.domain,
    daysAgo: -daysUntilIst(s.optedInAt, now),
    sharedWith: s.sharedWith.map((x) => x.firm),
  }));

  return (
    <InvestorConnectView
      pendingIntros={data.pendingIntros}
      investors={data.investors}
      optIns={optIns}
      canEdit={canEdit(session.role, "investors")}
      canOpenRequests={canView(session.role, "requests")}
    />
  );
}
