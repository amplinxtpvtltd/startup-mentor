/**
 * Mentor review (Screen 17a, Superadmin PRD §6.4 "Approve"; prototype `mentor-review.html`).
 *
 * Opened from Mentors → Approve. Shows the mentor's profile, expertise, engagement model,
 * contact (AmpliNxt only) and the signed NDA / MoA, then the decision bar while the record is
 * "Pending approval". Decided records open read-only with a result banner.
 *
 * Server Component: role check, load by id (unknown id → Not found page).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink, DocumentList, InfoCard, ResultBanner } from "@/components/mentors/DetailParts";
import { MentorReviewActions } from "@/components/mentors/MentorReviewActions";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { getMentorApproval } from "@/lib/mentors/data";
import { APPROVAL_TYPE_LABEL, engagementSummary, type ApprovalDetail } from "@/lib/mentors/model";
import { adminRoutes } from "@/lib/routes";
import { daysAgoLabel } from "@/lib/users/model";
import { initialsOf } from "@/lib/format";
import { isRecordId } from "@/lib/ids";

export const metadata: Metadata = { title: "Mentor review" };

/** Field names for the "Requested change" card (profile changes). */
const CHANGE_FIELD: Record<ApprovalDetail["changes"][number]["field"], string> = {
  organisation: "Organisation",
  engagement_model: "Engagement model",
};

/** The banner for a decided record (none while pending). */
function banner(r: ApprovalDetail) {
  const onboarding = r.type === "onboarding";
  switch (r.status) {
    case "accepted":
      return onboarding ? (
        <ResultBanner tone="ok" text={`${r.mentorName} is approved and Active.`} sub="The mentor is visible to startups and a welcome email was sent." />
      ) : (
        <ResultBanner tone="ok" text="This profile change was accepted." />
      );
    case "changes_requested":
      return (
        <ResultBanner
          tone="info"
          text={`Changes were requested from ${r.mentorName}.`}
          sub={r.requestedChanges ? `Items: ${r.requestedChanges.items.join(", ")}. Note: ${r.requestedChanges.note}` : null}
        />
      );
    case "not_approved":
      return <ResultBanner tone="bad" text={onboarding ? `${r.mentorName} was not approved.` : "This profile change was rejected."} sub={r.reason ? `Reason: ${r.reason}` : null} />;
    case "withdrawn":
      return <ResultBanner tone="info" text="The mentor took this change back." />;
    default:
      return null;
  }
}

export default async function MentorReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSection("users");
  const { id } = await params;
  if (!isRecordId(id)) notFound();
  const record = await getMentorApproval(id);
  if (!record) notFound();
  const now = currentTime();
  const pending = record.status === "pending_approval";

  return (
    <div className="max-w-5xl">
      <BackLink href={adminRoutes.mentors("approve")} />

      {/* Header: avatar, name, status, "Onboarding · submitted 2 days ago". */}
      <div className="flex items-center gap-3 lg:gap-4">
        <div aria-hidden="true" className="w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-primary-container text-on-primary text-title flex items-center justify-center shrink-0">
          {initialsOf(record.mentorName) || "?"}
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 lg:gap-3">
            <h1 className="text-headline-sm lg:text-headline-md text-text-heading">{record.mentorName}</h1>
            <StatusBadge kind="mentor_approval" status={record.status} />
          </div>
          <p className="text-body-sm lg:text-body-md text-on-surface-variant tabular-nums">
            {APPROVAL_TYPE_LABEL[record.type]} · submitted {daysAgoLabel(record.submittedAt, now, true)}
          </p>
        </div>
      </div>

      {banner(record)}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 items-start mt-5">
        <div className="lg:col-span-2 flex flex-col gap-4">
          {/* Profile change: what the mentor asked to change (old → new). */}
          {record.type === "profile_change" && record.changes.length > 0 && (
            <InfoCard title="Requested change">
              <dl className="flex flex-col gap-2">
                {record.changes.map((c) => (
                  <div key={c.field} className="flex flex-col sm:flex-row sm:gap-3">
                    <dt className="text-body-sm text-text-caption sm:w-40 shrink-0">{CHANGE_FIELD[c.field]}</dt>
                    <dd className="text-body-md text-text-heading break-words">
                      {c.from || "—"} <span aria-label="changes to">→</span> {c.to || "—"}
                    </dd>
                  </div>
                ))}
              </dl>
            </InfoCard>
          )}
          <InfoCard title="Professional details">
            <p className="text-body-md text-on-surface-variant">
              {[
                [record.designation, record.organisation].filter(Boolean).join(", "),
                record.experience && `${record.experience} of experience`,
                record.city,
              ]
                .filter(Boolean)
                .join(" · ") || "Not added."}
            </p>
          </InfoCard>
          <InfoCard title="Expertise">
            {record.expertise.length ? (
              <ul className="flex flex-wrap gap-2">
                {record.expertise.map((x) => (
                  <li key={x} className="inline-flex items-center px-3 py-1 rounded-full bg-surface-container-low text-on-surface text-label-md">
                    {x}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body-md text-text-caption">Not added.</p>
            )}
          </InfoCard>
          <InfoCard title="Engagement model">
            <p className="text-body-md text-on-surface-variant tabular-nums">{record.engagement ? engagementSummary(record.engagement) : "Not set yet (the mentor sets it in Profile)."}</p>
          </InfoCard>
          <InfoCard title="Contact (visible to AmpliNxt only)">
            <p className="text-body-md text-on-surface-variant tabular-nums break-words">
              {[record.email, record.phone].filter(Boolean).join(" · ")}
            </p>
          </InfoCard>
        </div>
        <InfoCard title="Signed documents" className="gap-3">
          {record.documents.length ? <DocumentList documents={record.documents} /> : <p className="text-body-md text-text-caption">No documents uploaded.</p>}
        </InfoCard>
      </div>

      {pending && canEdit(session.role, "users") && <MentorReviewActions approvalId={record.id} type={record.type} mentorName={record.mentorName} />}
    </div>
  );
}
