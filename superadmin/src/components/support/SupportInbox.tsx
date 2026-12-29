"use client";

/**
 * Support inbox list (SA-05; prototype `support.html`, Screen 25).
 *
 * Messages sent from the Help box in the mentor and startup portals. Replies are sent by email.
 * Website: filters Status (All / Open / Replied) and Role (All / Mentor / Startup) apply at once;
 * table From · Role · Page · Time · Message · Status · Action.
 * Mobile: "Filters" button opens a bottom sheet (Apply); one card per message.
 * Action: "Reply" (Open, filled button) or "View" (Replied, outlined) → the message page.
 *
 * Filters and the page number live in the address; the server filters, sorts (Open first,
 * then newest) and pages. Message text is rendered as plain text (React escapes it).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { FiltersButton } from "@/components/ui/FiltersButton";
import { Pager } from "@/components/ui/Pager";
import { timeAgo, formatDateTime } from "@/lib/datetime";
import { adminRoutes } from "@/lib/routes";
import type { SupportFilters, SupportMessage } from "@/lib/support";
import { ROLE_FILTER_OPTIONS, SENDER_ROLE_LABEL, STATUS_FILTER_OPTIONS, plainText, supportQuery } from "./supportRules";

export function SupportInbox({
  rows,
  total,
  pageSize,
  filters,
  canReply,
  now,
}: {
  rows: SupportMessage[];
  total: number;
  pageSize: number;
  filters: SupportFilters;
  canReply: boolean;
  /** Server time of this render, so "2 hours ago" matches on server and browser. */
  now: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Mobile sheet: its own draft of the filters, applied only on "Apply".
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState(filters);

  /** Puts new filters in the address; the server page loads the matching messages. */
  function go(next: SupportFilters) {
    startTransition(() => router.replace(`${adminRoutes.support}${supportQuery(next)}`, { scroll: false }));
  }
  /** Changing a filter always goes back to page 1. */
  const setFilter = (patch: Partial<SupportFilters>) => go({ ...filters, ...patch, page: 1 });
  const activeCount = (filters.status !== "all" ? 1 : 0) + (filters.role !== "all" ? 1 : 0);

  /** "Reply" for an Open message (filled), "View" once replied (outlined). */
  function actionLink(m: SupportMessage, full: boolean) {
    const open = m.status === "open" && canReply;
    const label = open ? "Reply" : "View";
    return (
      <Link
        href={adminRoutes.supportMessage(m.id)}
        aria-label={`${label}: ${m.fromName}`}
        className={`inline-flex items-center justify-center rounded-lg text-label-md ${full ? "w-full h-11" : "h-9 px-4"} ${
          open ? "bg-primary-container hover:bg-primary-hover text-on-primary" : "border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft"
        }`}
      >
        {label}
      </Link>
    );
  }

  return (
    <div className="max-w-6xl">
      <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Support inbox</h1>
      <p className="text-body-sm lg:text-body-md text-on-surface-variant mt-1">Messages from mentors and startups. Replies are sent by email.</p>

      {/* Website filters: apply at once. */}
      <div className="hidden lg:flex flex-wrap items-end gap-4 mt-5">
        <div className="min-w-[180px]">
          <Select
            label="Status"
            options={STATUS_FILTER_OPTIONS}
            value={filters.status}
            onChange={(e) => setFilter({ status: e.target.value as SupportFilters["status"] })}
          />
        </div>
        <div className="min-w-[180px]">
          <Select
            label="Role"
            options={ROLE_FILTER_OPTIONS}
            value={filters.role}
            onChange={(e) => setFilter({ role: e.target.value as SupportFilters["role"] })}
          />
        </div>
      </div>

      {/* Mobile: Filters button (opens the bottom sheet with the current filters). */}
      <FiltersButton
        count={activeCount}
        onClick={() => {
          setDraft(filters);
          setSheetOpen(true);
        }}
      />

      <div aria-busy={pending} className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {rows.length === 0 ? (
          <div className="mt-5 bg-surface-card rounded-xl border border-border-subtle">
            <EmptyState
              icon="support_agent"
              title={activeCount > 0 ? "No messages found." : "No messages yet."}
              description={activeCount > 0 ? "Try different filters." : "Messages from mentors and startups will appear here."}
            />
          </div>
        ) : (
          <>
            {/* Website: table. */}
            <section aria-label="Support messages" className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface">
                    {["From", "Role", "Page", "Time", "Message", "Status"].map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 text-label-sm text-text-caption">
                        {h}
                      </th>
                    ))}
                    <th scope="col" className="px-4 py-3 text-label-sm text-text-caption text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {rows.map((m) => (
                    <tr key={m.id} className="animate-up">
                      <td className="px-4 py-4 text-label-md text-text-heading">{plainText(m.fromName)}</td>
                      <td className="px-4 py-4 text-body-sm text-on-surface-variant whitespace-nowrap">{SENDER_ROLE_LABEL[m.role]}</td>
                      <td className="px-4 py-4 text-body-sm text-on-surface-variant whitespace-nowrap">{plainText(m.page)}</td>
                      <td className="px-4 py-4 text-body-sm text-on-surface-variant whitespace-nowrap tabular-nums">
                        <time dateTime={new Date(m.sentAt).toISOString()} title={formatDateTime(m.sentAt)}>
                          {timeAgo(m.sentAt, now)}
                        </time>
                      </td>
                      <td className="px-4 py-4 text-body-sm text-on-surface max-w-xs">
                        <span className="line-clamp-2 break-words">{plainText(m.message)}</span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <StatusBadge kind="support" status={m.status} />
                      </td>
                      <td className="px-4 py-4 text-right whitespace-nowrap">{actionLink(m, false)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Mobile: one card per message. */}
            <section aria-label="Support messages" className="lg:hidden mt-4 flex flex-col gap-3">
              {rows.map((m) => (
                <article key={m.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2 animate-up">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-title text-text-heading break-words min-w-0">{plainText(m.fromName)}</h2>
                    <StatusBadge kind="support" status={m.status} className="shrink-0" />
                  </div>
                  <p className="text-body-sm text-on-surface-variant tabular-nums">
                    {SENDER_ROLE_LABEL[m.role]} · {plainText(m.page)} · {timeAgo(m.sentAt, now)}
                  </p>
                  <p className="text-body-md text-on-surface line-clamp-3 break-words">{plainText(m.message)}</p>
                  {actionLink(m, true)}
                </article>
              ))}
            </section>
          </>
        )}

        <Pager page={filters.page} pageSize={pageSize} total={total} disabled={pending} onPage={(page) => go({ ...filters, page })} />
      </div>

      {/* Mobile filters bottom sheet: changes apply on "Apply". */}
      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filters">
        <div className="flex flex-col gap-4">
          <Select
            label="Status"
            options={STATUS_FILTER_OPTIONS}
            value={draft.status}
            onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value as SupportFilters["status"] }))}
          />
          <Select
            label="Role"
            options={ROLE_FILTER_OPTIONS}
            value={draft.role}
            onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value as SupportFilters["role"] }))}
          />
          <Button
            className="w-full h-12"
            onClick={() => {
              setSheetOpen(false);
              go({ ...draft, page: 1 });
            }}
          >
            Apply
          </Button>
        </div>
      </Modal>
    </div>
  );
}
