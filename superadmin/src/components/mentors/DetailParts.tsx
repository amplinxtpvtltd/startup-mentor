import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { StoredDocument } from "@/lib/mentors/model";
import { adminRoutes } from "@/lib/routes";

/**
 * Small building blocks shared by Mentor review and Association detail (no browser code,
 * so they render on the server).
 */

/** "← Back to mentors" link (website; on mobile the top bar has the back arrow). */
export function BackLink({ href }: { href: string }) {
  return (
    <Link href={href} className="hidden lg:inline-flex items-center gap-1 text-label-md text-link hover:underline mb-4">
      <Icon name="arrow_back" size={18} />
      Back to mentors
    </Link>
  );
}

/** A white card with a heading (each card is a labelled region for screen readers). */
export function InfoCard({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={`bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-2 ${className}`}>
      <h2 className="text-title text-text-heading">{title}</h2>
      {children}
    </section>
  );
}

/** Result banner after a decision: green (approved), blue (changes requested) or red (not approved / rejected). */
export function ResultBanner({ tone, text, sub }: { tone: "ok" | "info" | "bad"; text: string; sub?: string | null }) {
  const style = tone === "ok" ? "bg-green-bg text-green-text" : tone === "info" ? "bg-blue-bg text-blue-text" : "bg-error-container text-on-error-container";
  const icon = tone === "ok" ? "check_circle" : tone === "info" ? "info" : "cancel";
  return (
    <div role="status" className={`rounded-lg p-4 mt-5 flex items-start gap-3 animate-up ${style}`}>
      <Icon name={icon} size={20} className="shrink-0 mt-px" />
      <div>
        <p className="text-body-md">{text}</p>
        {sub && <p className="text-body-sm mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

/**
 * Stored documents with status, reason and View / Download.
 * The links go to our own document address, which checks the role and then sends the browser to a
 * short-lived signed link. A file that failed the virus scan has no link.
 * `layout="row"` puts the buttons on the right on the website (Association page).
 */
export function DocumentList({ documents, layout = "stack" }: { documents: StoredDocument[]; layout?: "stack" | "row" }) {
  const button =
    "inline-flex items-center justify-center gap-1.5 h-11 lg:h-10 px-3 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md whitespace-nowrap flex-1";
  return (
    <div className="flex flex-col divide-y divide-border-subtle">
      {documents.map((doc) => (
        <div key={doc.id} className={`py-4 first:pt-0 last:pb-0 flex flex-col gap-2 ${layout === "row" ? "lg:flex-row lg:items-center lg:justify-between lg:gap-3" : ""}`}>
          <div className="flex flex-col gap-1.5 min-w-0">
            <p className="text-body-sm text-on-surface break-all">
              {doc.label} · {doc.fileName}
            </p>
            <StatusBadge kind="document" status={doc.status} className="self-start" />
            {doc.status === "rejected" && doc.reason && <p className="text-body-sm text-status-error">Reason: {doc.reason}</p>}
          </div>
          {doc.infected ? (
            <p className="text-body-sm text-status-error">This file failed the virus scan and cannot be opened.</p>
          ) : (
            <div className={`flex gap-2 ${layout === "row" ? "lg:flex-none" : ""}`}>
              <a href={adminRoutes.mentorDocument(doc.id)} target="_blank" rel="noopener noreferrer" aria-label={`View ${doc.label}`} className={button}>
                <Icon name="visibility" size={18} />
                View
              </a>
              <a href={adminRoutes.mentorDocument(doc.id, true)} target="_blank" rel="noopener noreferrer" aria-label={`Download ${doc.label}`} className={button}>
                <Icon name="download" size={18} />
                Download
              </a>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
