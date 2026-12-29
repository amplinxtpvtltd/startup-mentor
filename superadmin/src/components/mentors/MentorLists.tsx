"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { APPROVAL_TYPE_LABEL, ASSOCIATION_KIND_LABEL, type ApprovalRow, type AssociationRow, type InviteRow } from "@/lib/mentors/model";
import { adminRoutes } from "@/lib/routes";
import { daysAgoLabel } from "@/lib/users/model";

/**
 * The three Mentors lists (prototype mentors.html). Website = table in a white card;
 * mobile = stacked cards. Each list receives one page of rows from the server.
 */

/** Shared table frame: header cells from `columns`, last column right-aligned ("Action"). */
function Table({ label, columns, children }: { label: string; columns: string[]; children: ReactNode }) {
  return (
    <section aria-label={label} className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-border-subtle bg-surface">
            {columns.map((c, i) => (
              <th key={c} scope="col" className={`px-4 py-3 text-label-sm text-text-caption ${i === columns.length - 1 ? "text-right" : ""}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">{children}</tbody>
      </table>
    </section>
  );
}

/** Link styled as a button: filled for "Review", outlined for "View". Full width on mobile cards. */
function RowLink({ href, filled, full, label, children }: { href: string; filled?: boolean; full?: boolean; label: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`${full ? "w-full min-h-11 mt-1" : "h-11 lg:h-9 px-4"} inline-flex items-center justify-center rounded-lg text-label-md whitespace-nowrap ${
        filled ? "bg-primary-container hover:bg-primary-hover text-on-primary" : "border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft"
      }`}
    >
      {children}
    </Link>
  );
}

// ---------- Invite tab ----------

/**
 * Invitations and admin-added mentors. Admin-added rows get "Reset password" or "Resend link"
 * (same method as at creation) for roles that may edit.
 */
export function InviteList({ rows, now, canEdit, onReset }: { rows: InviteRow[]; now: number; canEdit: boolean; onReset: (row: Extract<InviteRow, { kind: "admin_added" }>) => void }) {
  const when = (row: InviteRow) => daysAgoLabel(row.kind === "invitation" ? row.sentAt : row.addedAt, now);
  const pill = (row: InviteRow) =>
    <StatusBadge kind="mentor_invite" status={row.kind === "invitation" ? row.status : "added_by_admin"} />;

  /** The reset button of an admin-added mentor (nothing for invitations). */
  function resetButton(row: InviteRow, full: boolean) {
    if (row.kind !== "admin_added" || !canEdit) return null;
    const isLink = row.method === "link";
    return (
      <button
        type="button"
        onClick={() => onReset(row)}
        aria-label={isLink ? `Resend set-password link to ${row.name}` : `Reset password for ${row.name}`}
        className={`${full ? "w-full min-h-11 mt-1" : "h-11 lg:h-9 px-4"} inline-flex items-center justify-center rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md whitespace-nowrap`}
      >
        {isLink ? "Resend link" : "Reset password"}
      </button>
    );
  }

  return (
    <>
      <Table label="Invited mentors" columns={["Name", "Email", "Invited", "Status", "Action"]}>
        {rows.map((row) => (
          <tr key={`${row.kind}-${row.id}`} className="animate-up">
            <td className="px-4 py-4 text-label-md text-text-heading">{row.name}</td>
            <td className="px-4 py-4 text-body-sm text-on-surface-variant break-all">{row.email}</td>
            <td className="px-4 py-4 text-body-sm text-on-surface-variant tabular-nums">{when(row)}</td>
            <td className="px-4 py-4">{pill(row)}</td>
            <td className="px-4 py-4 text-right">{resetButton(row, false)}</td>
          </tr>
        ))}
      </Table>
      <section aria-label="Invited mentors" className="lg:hidden mt-4 flex flex-col gap-3">
        {rows.map((row) => (
          <article key={`${row.kind}-${row.id}`} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-1 animate-up">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-title text-text-heading">{row.name}</h2>
              <span className="shrink-0">{pill(row)}</span>
            </div>
            <p className="text-body-sm text-on-surface-variant break-all">{row.email}</p>
            <p className="text-body-sm text-on-surface-variant tabular-nums">{when(row)}</p>
            {resetButton(row, true)}
          </article>
        ))}
      </section>
    </>
  );
}

// ---------- Approve tab ----------

/** Onboarding and profile-change approvals. "Review" (filled) while pending, "View" otherwise. */
export function ApprovalList({ rows, now }: { rows: ApprovalRow[]; now: number }) {
  const action = (row: ApprovalRow, full: boolean) => {
    const pending = row.status === "pending_approval";
    return (
      <RowLink href={adminRoutes.mentorReview(row.id)} filled={pending} full={full} label={`${pending ? "Review" : "View"} ${row.mentorName}`}>
        {pending ? "Review" : "View"}
      </RowLink>
    );
  };
  return (
    <>
      <Table label="Mentor approvals" columns={["Mentor", "Type", "Submitted", "Status", "Action"]}>
        {rows.map((row) => (
          <tr key={row.id} className="animate-up">
            <td className="px-4 py-4 text-label-md text-text-heading">{row.mentorName}</td>
            <td className="px-4 py-4 text-body-sm text-on-surface-variant">{APPROVAL_TYPE_LABEL[row.type]}</td>
            <td className="px-4 py-4 text-body-sm text-on-surface-variant tabular-nums">{daysAgoLabel(row.submittedAt, now)}</td>
            <td className="px-4 py-4">
              <StatusBadge kind="mentor_approval" status={row.status} />
            </td>
            <td className="px-4 py-4 text-right">{action(row, false)}</td>
          </tr>
        ))}
      </Table>
      <section aria-label="Mentor approvals" className="lg:hidden mt-4 flex flex-col gap-3">
        {rows.map((row) => (
          <article key={row.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2 animate-up">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <h2 className="text-title text-text-heading">{row.mentorName}</h2>
                <p className="text-body-sm text-on-surface-variant tabular-nums">
                  {APPROVAL_TYPE_LABEL[row.type]} · {daysAgoLabel(row.submittedAt, now)}
                </p>
              </div>
              <span className="shrink-0">
                <StatusBadge kind="mentor_approval" status={row.status} />
              </span>
            </div>
            {action(row, true)}
          </article>
        ))}
      </section>
    </>
  );
}

// ---------- Association tab ----------

/** Renew / Extend / Close requests from Active mentors. Always "View" (decisions are on the detail page). */
export function AssociationList({ rows, now }: { rows: AssociationRow[]; now: number }) {
  const action = (row: AssociationRow, full: boolean) => (
    <RowLink href={adminRoutes.association(row.id)} full={full} label={`View ${ASSOCIATION_KIND_LABEL[row.kind].toLowerCase()} request — ${row.mentorName}`}>
      View
    </RowLink>
  );
  return (
    <>
      <Table label="Association requests" columns={["Mentor", "Request", "Submitted", "Status", "Action"]}>
        {rows.map((row) => (
          <tr key={row.id} className="animate-up">
            <td className="px-4 py-4 text-label-md text-text-heading">{row.mentorName}</td>
            <td className="px-4 py-4 text-body-sm text-on-surface-variant">{ASSOCIATION_KIND_LABEL[row.kind]}</td>
            <td className="px-4 py-4 text-body-sm text-on-surface-variant tabular-nums">{daysAgoLabel(row.submittedAt, now)}</td>
            <td className="px-4 py-4">
              <StatusBadge kind="request" status={row.status} />
            </td>
            <td className="px-4 py-4 text-right">{action(row, false)}</td>
          </tr>
        ))}
      </Table>
      <section aria-label="Association requests" className="lg:hidden mt-4 flex flex-col gap-3">
        {rows.map((row) => (
          <article key={row.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-3 animate-up">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <h2 className="text-title text-text-heading">{row.mentorName}</h2>
                <p className="text-body-sm text-on-surface-variant tabular-nums">
                  {ASSOCIATION_KIND_LABEL[row.kind]} · {daysAgoLabel(row.submittedAt, now)}
                </p>
              </div>
              <span className="shrink-0">
                <StatusBadge kind="request" status={row.status} />
              </span>
            </div>
            {action(row, true)}
          </article>
        ))}
      </section>
    </>
  );
}
