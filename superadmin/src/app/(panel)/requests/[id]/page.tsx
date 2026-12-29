/**
 * Request detail (SA-02 to SA-04, Superadmin PRD §3 and §8; prototype `request-detail.html`).
 *
 * Server Component: checks the role, loads the request by id from the API seam and hands
 * it to the client view (cards, Accept / Reject, pop-ups). Unknown or malformed id → the
 * "not found" screen. Accept / Reject buttons only for roles that may edit Requests.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RequestDetailView } from "@/components/requests/RequestDetailView";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import { getRequest } from "@/lib/requests";

export const metadata: Metadata = { title: "Request" };

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSection("requests"); // role check first
  const { id } = await params;
  // Ids come from the address: refuse anything that is not a plain id before calling the API.
  if (!isRecordId(id)) notFound();

  const request = await getRequest(id);
  if (!request) notFound();

  return <RequestDetailView request={request} canEdit={canEdit(session.role, "requests")} now={currentTime()} />;
}
