/**
 * SOPs (SA-18, Superadmin PRD §6.8; prototype `sops.html`, Screen 24 + pop-up 24a).
 *
 * Server Component: checks the role (Super Admin only, PRD §4.2), loads the SOPs from the
 * API seam and hands them to the client list. Website = table, mobile = cards with
 * "Upload SOP" fixed above the footer tabs (both drawn by `SopsView`).
 */
import type { Metadata } from "next";
import { SopsView } from "@/components/sops/SopsView";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { getSops } from "@/lib/sops";

export const metadata: Metadata = { title: "SOPs" };

export default async function SopsPage() {
  const session = await requireSection("sops"); // role check first
  const sops = await getSops();

  return <SopsView sops={sops} canEdit={canEdit(session.role, "sops")} now={currentTime()} />;
}
