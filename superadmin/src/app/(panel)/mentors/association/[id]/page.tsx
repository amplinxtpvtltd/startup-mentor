/**
 * Association request detail (Screen 18a, Superadmin PRD §6.4 "Association"; prototype
 * `association-detail.html`).
 *
 * An Active mentor asks to Renew, Extend or Close their association. Cards: Current association
 * (terms, end date, open startups) · Signed documents on file (Renew and Extend) · Mentor's note. Approve / Reject only while pending; decided requests show a result banner.
 *
 * Server Component: role check, load by id (unknown id → Not found page).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AssociationActions } from "@/components/mentors/AssociationActions";
import { BackLink, DocumentList, InfoCard, ResultBanner } from "@/components/mentors/DetailParts";
import { Alert } from "@/components/ui/Alert";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime, daysUntilIst, formatDate } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import { getAssociationRequest } from "@/lib/mentors/data";
import { ASSOCIATION_KIND_LABEL, engagementSummary, type AssociationKind } from "@/lib/mentors/model";
import { adminRoutes } from "@/lib/routes";
import { daysAgoLabel } from "@/lib/users/model";

export const metadata: Metadata = { title: "Association request" };

/** What "approved" means for each kind (result banner). */
const DONE: Record<AssociationKind, string> = {
  renew: "The association is renewed.",
  extend: "The association is extended.",
  close: "The association is closed.",
};

/** "ends in 20 days" / "ends today" / "ended on 2 Dec 2026" / "no end date set". */
function endsText(endsAt: number | null, now: number): string {
  if (endsAt === null) return "no end date set";
  const days = daysUntilIst(endsAt, now);
  if (days < 0) return `ended on ${formatDate(endsAt)}`;
  if (days === 0) return "ends today";
  return days === 1 ? "ends tomorrow" : `ends in ${days} days`;
}

export default async function AssociationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSection("users");
  const { id } = await params;
  if (!isRecordId(id)) notFound();
  const request = await getAssociationRequest(id);
  if (!request) notFound();
  const now = currentTime();
  const kind = ASSOCIATION_KIND_LABEL[request.kind];
  const pending = request.status === "pending";
  // A Close needs every open startup finished first (PRD §6.4); the server enforces it too.
  const closeBlocked = request.kind === "close" && request.openStartups > 0;

  return (
    <div className="max-w-4xl">
      <BackLink href={adminRoutes.mentors("association")} />

      <div className="flex flex-wrap items-center gap-2 lg:gap-3">
        <h1 className="text-headline-sm lg:text-headline-md text-text-heading">{kind} association</h1>
        <StatusBadge kind="request" status={request.status} />
      </div>
      <p className="text-body-sm lg:text-body-md text-on-surface-variant mt-1 tabular-nums">
        {request.mentorName} · requested {daysAgoLabel(request.submittedAt, now, true)}
      </p>

      {request.status === "accepted" && <ResultBanner tone="ok" text="This request was approved." sub={`${DONE[request.kind]} ${request.mentorName} was notified.`} />}
      {request.status === "rejected" && <ResultBanner tone="bad" text="This request was rejected." sub={request.reason ? `Reason: ${request.reason}` : null} />}
      {request.status === "withdrawn" && <ResultBanner tone="info" text="The mentor withdrew this request." />}

      <div className="flex flex-col gap-4 mt-5">
        <InfoCard title="Current association" className="gap-1">
          <p className="text-body-md text-on-surface-variant tabular-nums">
            {[request.engagement ? engagementSummary(request.engagement) : null, endsText(request.endsAt, now)].filter(Boolean).join(" · ")}
          </p>
          <p className="text-body-md text-on-surface tabular-nums">Open startups: {request.openStartups}</p>
        </InfoCard>
        {request.documents.length > 0 && (
          <InfoCard title="Signed documents on file" className="gap-3">
            <DocumentList documents={request.documents} layout="row" />
          </InfoCard>
        )}
        {request.note && (
          <InfoCard title="Mentor's note" className="gap-1">
            <p className="text-body-md text-on-surface-variant whitespace-pre-line break-words">{request.note}</p>
          </InfoCard>
        )}
      </div>

      {pending && closeBlocked && (
        <Alert tone="warning" className="mt-5 mb-0" title="Open startups must be closed first.">
          {request.mentorName} still has {request.openStartups} open {request.openStartups === 1 ? "startup" : "startups"}. Approve becomes available when they are closed.
        </Alert>
      )}

      {pending && canEdit(session.role, "users") && <AssociationActions requestId={request.id} mentorName={request.mentorName} blocked={closeBlocked} />}
    </div>
  );
}
