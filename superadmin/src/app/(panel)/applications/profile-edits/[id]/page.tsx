/**
 * Profile edit detail (SA-13 Screen 14a, Superadmin PRD §6.3; prototype `profile-edit-detail.html`).
 *
 * A startup asked to change its name, category, stage or company documents. AmpliNxt compares
 * the current and requested values and approves or rejects (reason required).
 *
 * Server Component: role check, load the edit, then
 *   title "Profile edit" + status · "<startup> · requested N days ago" · result banner ·
 *   comparison (website: table Field · Current · Requested; phone: one card per field) ·
 *   View / Download of the new file (document changes only) ·
 *   action bar + info line while pending.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileEditActions } from "@/components/applications/ProfileEditActions";
import { ResultBanner } from "@/components/applications/ResultBanner";
import { MOBILE_CARD, TD, TH } from "@/components/applications/styles";
import { Icon } from "@/components/ui/Icon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { daysAgo, profileEditDocumentHref } from "@/lib/applications/display";
import { getProfileEdit } from "@/lib/applications/profileEdits";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { currentTime } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";

export const metadata: Metadata = { title: "Profile edit" };

/** Link look of the View / Download buttons. */
const FILE_BTN =
  "inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md whitespace-nowrap flex-1 lg:flex-none";

export default async function ProfileEditPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSection("applications");
  const { id } = await params;
  if (!isRecordId(id)) notFound();
  const edit = await getProfileEdit(id);
  if (!edit) notFound();

  const now = currentTime();
  const pending = edit.status === "pending";

  return (
    <div className="max-w-5xl">
      {/* Website only: back link (phones use the back arrow in the top bar). */}
      <Link href={adminRoutes.applications("profile-edits")} className="hidden lg:inline-flex items-center gap-1 text-label-md text-link hover:underline mb-4">
        <Icon name="arrow_back" size={18} />
        Back to profile edits
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Profile edit</h1>
        <StatusBadge kind="request" status={edit.status} />
      </div>
      <p className="text-body-md text-on-surface-variant mt-1 mb-5 tabular-nums">
        {edit.startupName} · requested {daysAgo(edit.requestedAt, now, "today")}
      </p>

      {/* Result banner once decided (prototype wording). */}
      {edit.status === "accepted" && (
        <ResultBanner tone="ok" text="This edit was approved." sub={`${edit.startupName} was notified and its profile now shows the new values.`} />
      )}
      {edit.status === "rejected" && <ResultBanner tone="bad" text="This edit was rejected." sub={edit.rejectionReason ? `Reason: ${edit.rejectionReason}` : null} />}

      {/* Website: comparison table in a white card. */}
      <section aria-label="Profile edit comparison" className="hidden lg:block bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border-subtle bg-surface">
              <th scope="col" className={TH}>
                Field
              </th>
              <th scope="col" className={TH}>
                Current
              </th>
              <th scope="col" className={TH}>
                Requested
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {edit.changes.map((change) => (
              <tr key={change.field}>
                <th scope="row" className={`${TD} text-label-md text-text-heading font-semibold`}>
                  {change.field}
                </th>
                <td className={`${TD} text-body-md text-on-surface-variant break-words`}>{change.current}</td>
                <td className={`${TD} text-label-md text-text-heading break-words`}>{change.requested}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Phone: one card per field. */}
      <section aria-label="Profile edit comparison" className="lg:hidden flex flex-col gap-3">
        {edit.changes.map((change) => (
          <article key={change.field} className={MOBILE_CARD}>
            <h2 className="text-title text-text-heading">{change.field}</h2>
            <div className="flex flex-col gap-1 pt-2 border-t border-border-subtle">
              <span className="text-label-md text-on-surface-variant">Current</span>
              <p className="text-body-md text-on-surface-variant break-words">{change.current}</p>
            </div>
            <div className="flex flex-col gap-1 pt-2 border-t border-border-subtle">
              <span className="text-label-md text-on-surface-variant">Requested</span>
              <p className="text-title text-text-heading break-words">{change.requested}</p>
            </div>
          </article>
        ))}
      </section>

      {/* Document change: open the new file before deciding (role-checked, 5-minute link). */}
      {edit.hasFile && (
        <div className="mt-4 flex gap-2">
          <a href={profileEditDocumentHref(edit.id)} target="_blank" rel="noopener noreferrer" className={FILE_BTN}>
            <Icon name="visibility" size={18} />
            <span>View new file</span>
          </a>
          <a href={profileEditDocumentHref(edit.id, true)} className={FILE_BTN}>
            <Icon name="download" size={18} />
            <span>Download</span>
          </a>
        </div>
      )}

      {pending && canEdit(session.role, "applications") && <ProfileEditActions editId={edit.id} startupName={edit.startupName} />}
    </div>
  );
}
