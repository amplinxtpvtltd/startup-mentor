/**
 * Verify documents (SA-13 Screen 15a, Superadmin PRD §6.3; prototype `verify-docs.html`).
 *
 * A selected startup downloads the Program Agreement and Terms & Conditions, signs them and
 * uploads the signed copies. Here AmpliNxt opens each file (View / Download through a
 * signed link) and then verifies both (startup Onboarded) or rejects one or both with a reason.
 *
 * Server Component: role check, load the record, then
 *   title "Verify documents" + status · "<startup> · <cohort>" · result banner ·
 *   two document cards · info line · action bar (only while a decision is possible).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultBanner } from "@/components/applications/ResultBanner";
import { VerifyDocsActions } from "@/components/applications/VerifyDocsActions";
import { Icon } from "@/components/ui/Icon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { canVerifyOnboarding, daysAgo } from "@/lib/applications/display";
import { getOnboarding } from "@/lib/applications/onboarding";
import { ONBOARDING_DOC_KINDS, ONBOARDING_DOC_NAME, type OnboardingDocKind, type OnboardingRow } from "@/lib/applications/types";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";

export const metadata: Metadata = { title: "Verify documents" };

export default async function VerifyDocsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSection("applications");
  const { id } = await params;
  if (!isRecordId(id)) notFound();
  const record = await getOnboarding(id);
  if (!record) notFound();

  const now = currentTime();
  const ready = !!record.docs.agreement && !!record.docs.terms;
  const decidable = canVerifyOnboarding(record) && canEdit(session.role, "applications");

  return (
    <div className="max-w-5xl">
      {/* Website only: back link (phones use the back arrow in the top bar). */}
      <Link href={adminRoutes.applications("onboarding")} className="hidden lg:inline-flex items-center gap-1 text-label-md text-link hover:underline mb-4">
        <Icon name="arrow_back" size={18} />
        Back to onboarding
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Verify documents</h1>
        <StatusBadge kind="document" status={record.status} />
      </div>
      <p className="text-body-md text-on-surface-variant mt-1 mb-5 tabular-nums">
        {record.startupName} · {record.cohortName}
      </p>

      {/* Result banner: where the record stands (prototype wording). */}
      {record.status === "verified" ? (
        <ResultBanner tone="ok" text={`${record.startupName} is onboarded.`} sub="Boot Camp, Mentors and Investor Connect are now unlocked for the startup." />
      ) : record.status === "rejected" ? (
        <ResultBanner tone="warn" text="Waiting for the startup to upload the document again." />
      ) : !ready ? (
        <ResultBanner tone="warn" text="The startup has not sent both signed documents yet." />
      ) : null}

      <section aria-label="Signed documents" className="flex flex-col gap-3">
        {ONBOARDING_DOC_KINDS.map((kind) => (
          <DocumentCard key={kind} record={record} kind={kind} now={now} />
        ))}
      </section>

      {record.status !== "verified" && (
        <p className="mt-5 text-body-sm text-on-surface-variant">Marking the startup Onboarded unlocks Boot Camp, Mentors and Investor Connect for it.</p>
      )}

      {decidable && <VerifyDocsActions onboardingId={record.id} startupName={record.startupName} />}
    </div>
  );
}

/** Link look of the View / Download buttons. */
const FILE_BTN =
  "inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md whitespace-nowrap flex-1 lg:flex-none";

/** One signed document: name + status, file · uploaded N days ago, rejection reason, View / Download. */
function DocumentCard({ record, kind, now }: { record: OnboardingRow; kind: OnboardingDocKind; now: number }) {
  const doc = record.docs[kind];
  const name = ONBOARDING_DOC_NAME[kind];
  return (
    <article className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 animate-up">
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-title text-text-heading">{name}</h2>
          <StatusBadge kind="document" status={doc ? doc.status : "missing"} />
        </div>
        <p className="text-body-sm text-on-surface-variant tabular-nums break-all">
          {!doc ? "The startup has not sent this document yet." : doc.fileName ? `${doc.fileName} · ${daysAgo(doc.uploadedAt, now, "today")}` : "Waiting for a new file from the startup."}
        </p>
        {doc?.status === "rejected" && doc.reason && <p className="text-body-sm text-status-error break-words">Reason: {doc.reason}</p>}
      </div>
      {/* A rejected file is cleared, so there is nothing to open until the new one arrives. */}
      {doc?.fileName && (
        <div className="flex gap-2">
          <a href={adminRoutes.onboardingDocument(record.id, kind)} target="_blank" rel="noopener noreferrer" className={FILE_BTN} aria-label={`View ${name}`}>
            <Icon name="visibility" size={18} />
            <span>View</span>
          </a>
          <a href={adminRoutes.onboardingDocument(record.id, kind, true)} className={FILE_BTN} aria-label={`Download ${name}`}>
            <Icon name="download" size={18} />
            <span>Download</span>
          </a>
        </div>
      )}
    </article>
  );
}
