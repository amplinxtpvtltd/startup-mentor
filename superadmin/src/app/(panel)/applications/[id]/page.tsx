/**
 * Application detail (SA-13 Screen 11a, Superadmin PRD §6.3; prototype `application-detail.html`).
 *
 * Server Component: checks the role, loads one application and shows
 *   header (name, status, cohort and domain chips, "Submitted …"), a result banner,
 *   Startup · Founders · Business profile (wide left column) and Documents (right column),
 *   then the action bar (Shortlist · Request missing documents · Reject).
 * Website: two columns, bar under the cards. Phone: stacked cards, bar fixed at the bottom.
 * Selected / Waitlisted / Not selected / Rejected / Onboarded are final here: no buttons,
 * only the banner. Contact details are shown to AmpliNxt only (PRD §9).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ApplicationActions } from "@/components/applications/ApplicationActions";
import { ApplicationDocuments } from "@/components/applications/ApplicationDocuments";
import { ApplicationStatusBadge } from "@/components/applications/badges";
import { ResultBanner, type BannerTone } from "@/components/applications/ResultBanner";
import { Icon } from "@/components/ui/Icon";
import { daysAgo } from "@/lib/applications/display";
import { getApplication } from "@/lib/applications/review";
import type { ApplicationDetail, ReviewStatus } from "@/lib/applications/types";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime, formatDate } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";

export const metadata: Metadata = { title: "Application" };

/** Statuses after which nothing more is decided on this page. */
const CLOSED: readonly ReviewStatus[] = ["selected", "waitlisted", "not_selected", "rejected", "onboarded"];

/** The note AmpliNxt gave with the final decision, for the banner. */
const noteLine = (app: ApplicationDetail) => (app.decisionNote ? `Note: ${app.decisionNote}` : undefined);

/** The banner for the current status (prototype wording), or null for an open application. */
function bannerFor(app: ApplicationDetail): { tone: BannerTone; text: string; sub?: string } | null {
  switch (app.status) {
    case "rejected":
      return { tone: "bad", text: "This application was rejected.", sub: app.rejectionReason ? `Reason: ${app.rejectionReason}` : undefined };
    case "selected":
      return { tone: "ok", text: "This startup is selected.", sub: noteLine(app) };
    case "onboarded":
      return { tone: "ok", text: "This startup is onboarded." };
    case "waitlisted":
      return { tone: "warn", text: "This startup is on the waitlist.", sub: noteLine(app) };
    case "not_selected":
      return {
        tone: "bad",
        text: "This startup was not selected.",
        sub: [app.decisionNote ? `Reason: ${app.decisionNote}` : "", app.reapplyFrom !== null ? `Can re-apply from ${formatDate(app.reapplyFrom)}` : ""].filter(Boolean).join(" · ") || undefined,
      };
    case "shortlisted":
      return { tone: "ok", text: "This application is shortlisted." };
    case "documents_requested": {
      const asked = app.documents.filter((d) => d.requested && !d.fileName).map((d) => d.name);
      return {
        tone: "warn",
        text: `Missing documents were requested from ${app.primaryContact}.`,
        sub: asked.length > 0 ? `Asked for: ${asked.join(", ")}` : undefined,
      };
    }
    default:
      return null;
  }
}

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSection("applications");
  const { id } = await params;
  if (!isRecordId(id)) notFound();
  const app = await getApplication(id);
  if (!app) notFound();

  const now = currentTime();
  const banner = bannerFor(app);
  const open = !CLOSED.includes(app.status);
  // Only what still has to be asked for: not uploaded, not asked yet, and no new file waiting for a check.
  const missingDocs = app.documents.filter((d) => !d.fileName && !d.requested && !d.pendingEditId).map((d) => ({ id: d.id, name: d.name }));
  const startupLines = [
    [app.foundedYear ? `Founded ${app.foundedYear}` : null, app.location || null].filter(Boolean).join(" · "),
    app.category ? `Category: ${app.category}` : "",
    app.website ? `Website: ${app.website}` : "",
    app.teamSize ? `Team size: ${app.teamSize}` : "",
    app.stage ? `Stage: ${app.stage}` : "",
    app.fundingStage ? `Funding stage: ${app.fundingStage}` : "",
  ].filter((line) => line !== "");

  return (
    <div className="max-w-6xl">
      {/* Website only: back link (phones use the back arrow in the top bar). */}
      <Link href={adminRoutes.applications()} className="hidden lg:inline-flex items-center gap-1 text-label-md text-link hover:underline mb-4">
        <Icon name="arrow_back" size={18} />
        Back to applications
      </Link>

      {/* Header: name, status, cohort and domain chips, submitted line. */}
      <div className="flex flex-wrap items-center gap-2 lg:gap-3">
        <h1 className="text-headline-sm lg:text-headline-md text-text-heading break-words">{app.startupName}</h1>
        <ApplicationStatusBadge status={app.status} />
        <Chip>{app.cohortName}</Chip>
        {app.domains.map((domain) => (
          <Chip key={domain}>{domain}</Chip>
        ))}
      </div>
      <p className="text-body-md text-on-surface-variant mt-1 mb-5 tabular-nums">Submitted {daysAgo(app.submittedAt, now, "today")}</p>

      {banner && <ResultBanner tone={banner.tone} text={banner.text} sub={banner.sub} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        <div className="lg:col-span-8 flex flex-col gap-4">
          <InfoCard id="h-startup" title="Startup">
            <ul className="flex flex-col gap-1 text-body-md text-on-surface">
              {startupLines.map((line) => (
                <li key={line} className="break-words">
                  {line}
                </li>
              ))}
            </ul>
          </InfoCard>

          <InfoCard id="h-founders" title="Founders">
            <div className="flex flex-col gap-1 text-body-md text-on-surface tabular-nums">
              {app.founders.map((f) => (
                <p key={`${f.email}-${f.name}`} className="break-words">
                  {[f.name, f.role, f.email, f.phone].filter(Boolean).join(" · ")}
                </p>
              ))}
            </div>
            <p className="text-label-md text-on-surface-variant pt-2 mt-1 border-t border-border-subtle">Primary contact: {app.primaryContact}</p>
          </InfoCard>

          <InfoCard id="h-profile" title="Business profile">
            {app.businessProfile.map((part) => (
              <div key={part.label} className="flex flex-col gap-0.5">
                <h3 className="text-label-md text-on-surface-variant">{part.label}</h3>
                <p className="text-body-md text-on-surface whitespace-pre-line break-words">{part.text}</p>
              </div>
            ))}
            {app.businessProfile.length === 0 && <p className="text-body-md text-text-caption">No business profile on this application.</p>}
          </InfoCard>
        </div>

        <div className="lg:col-span-4">
          <ApplicationDocuments applicationId={app.id} documents={app.documents} canEdit={canEdit(session.role, "applications")} />
        </div>
      </div>

      {open && canEdit(session.role, "applications") && (
        <ApplicationActions
          applicationId={app.id}
          startupName={app.startupName}
          primaryContact={app.primaryContact}
          canShortlist={app.status !== "shortlisted"}
          missingDocs={missingDocs}
        />
      )}
    </div>
  );
}

/** Grey pill for the cohort and domain next to the title. */
function Chip({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant text-label-sm">{children}</span>;
}

/** A white card with a heading (tied to the section for screen readers). */
function InfoCard({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-2">
      <h2 id={id} className="text-title text-text-heading">
        {title}
      </h2>
      {children}
    </section>
  );
}
