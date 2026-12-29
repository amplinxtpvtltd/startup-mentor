"use client";

import { useState } from "react";
import { saveMentorTemplatesAction } from "@/app/(panel)/mentors/actions";
import { TemplatesModal } from "@/components/applications/TemplatesModal";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tabs } from "@/components/ui/Tabs";
import { Pager } from "@/components/ui/Pager";
import { SearchBox } from "@/components/ui/SearchBox";
import { useAddressNav } from "@/components/users/useAddressNav";
import {
  MENTOR_TABS,
  MENTOR_TEMPLATES,
  TAB_HINTS,
  type ApprovalRow,
  type AssociationRow,
  type InviteRow,
  type MentorsTab,
  type MentorTabCounts,
  type MentorTemplate,
} from "@/lib/mentors/model";
import { adminRoutes } from "@/lib/routes";
import { SEARCH_MAX } from "@/lib/users/model";
import { InviteMentorModal } from "./InviteMentorModal";
import { ApprovalList, AssociationList, InviteList } from "./MentorLists";
import { ResetCredentialModal } from "./ResetCredentialModal";

/** The rows of the open tab only (the server loads just that list). */
export type MentorsTabData =
  | { tab: "invite"; rows: InviteRow[]; total: number }
  | { tab: "approve"; rows: ApprovalRow[]; total: number; templates: MentorTemplate[] }
  | { tab: "association"; rows: AssociationRow[]; total: number };

/** Empty-state copy per tab (prototype). */
const EMPTY: Record<MentorsTab, { title: string; text: string; icon: string }> = {
  invite: { title: "No invitations found.", text: "Invited mentors appear here.", icon: "forward_to_inbox" },
  approve: { title: "No approvals found.", text: "Mentor onboarding and profile changes appear here.", icon: "fact_check" },
  association: { title: "No association requests.", text: "Renew, extend or close requests from mentors appear here.", icon: "handshake" },
};

/** `/mentors?tab=approve&q=…&page=2` (Invite is the default tab, so it is left out). */
function mentorsHref(tab: MentorsTab, q: string, page: number): string {
  const base = adminRoutes.mentors(tab === "invite" ? undefined : tab);
  const extra = new URLSearchParams();
  if (q) extra.set("q", q);
  if (page > 1) extra.set("page", String(page));
  const text = extra.toString();
  if (!text) return base;
  return `${base}${base.includes("?") ? "&" : "?"}${text}`;
}

/**
 * Mentors screen body (client): title + Invite mentor / Add mentor, search, tabs with pending
 * counts, one-line hint, the open tab's list, pager, and the two pop-ups.
 */
export function MentorsView({
  data,
  q,
  page,
  pageSize,
  counts,
  canEdit,
  now,
}: {
  data: MentorsTabData;
  q: string;
  page: number;
  pageSize: number;
  counts: MentorTabCounts;
  canEdit: boolean;
  now: number;
}) {
  const { go, pending } = useAddressNav("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [resetFor, setResetFor] = useState<Extract<InviteRow, { kind: "admin_added" }> | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const tab = data.tab;

  const tabItems = MENTOR_TABS.map((t) => ({
    value: t.value,
    label: t.label,
    count: t.value === "approve" ? counts.approvalsPending || undefined : t.value === "association" ? counts.associationsPending || undefined : undefined,
  }));

  return (
    <div className="max-w-5xl">
      {/* Title + main buttons (website: top right; mobile: fixed bar at the bottom). */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Mentors</h1>
          <p className="text-body-md text-on-surface-variant mt-1">Invite mentors, approve their onboarding and manage associations.</p>
        </div>
        {canEdit && (
          <div className="hidden lg:flex shrink-0 items-center gap-3">
            <Button variant="secondary" className="border-primary-container! text-primary-container!" onClick={() => setInviteOpen(true)}>
              Invite mentor
            </Button>
            <ButtonLink href={adminRoutes.addMentor}>Add mentor</ButtonLink>
          </div>
        )}
      </div>

      {/* Mobile only: search by name or email (prototype). Searching keeps the open tab. */}
      <SearchBox className="lg:hidden mt-4" value={q} onSearch={(text) => go(mentorsHref(tab, text, 1))} label="Search mentor" placeholder="Search mentor" maxLength={SEARCH_MAX} />

      <div className="mt-5">
        <Tabs label="Mentor sections" items={tabItems} value={tab} onChange={(value) => go(mentorsHref(value, q, 1))} panelId="mentors-panel" />
      </div>
      <p className="text-label-md lg:text-body-md text-primary-container mt-3">{TAB_HINTS[tab]}</p>

      {/* Approve tab: the blank NDA and MoA. Without both, no mentor can finish onboarding. */}
      {data.tab === "approve" && canEdit && (
        <>
          {data.templates.length < MENTOR_TEMPLATES.length && (
            <Alert tone="warning" className="mt-4 mb-0">New mentors cannot finish onboarding until the blank NDA and MoA are uploaded here.</Alert>
          )}
          <Button variant="secondary" className="mt-4 w-full sm:w-auto border-primary-container! text-primary-container!" onClick={() => setTemplatesOpen(true)}>
            Upload document templates
          </Button>
          <TemplatesModal
            open={templatesOpen}
            onClose={() => setTemplatesOpen(false)}
            description="Mentors download these documents, sign them and upload the signed copies."
            docs={MENTOR_TEMPLATES}
            templates={data.templates}
            onSave={saveMentorTemplatesAction}
          />
        </>
      )}

      <div id="mentors-panel" role="tabpanel" aria-busy={pending} className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {data.rows.length === 0 ? (
          <div className="mt-5 bg-surface-card rounded-xl border border-border-subtle">
            <EmptyState icon={EMPTY[tab].icon} title={EMPTY[tab].title} description={EMPTY[tab].text} />
          </div>
        ) : (
          <>
            {data.tab === "invite" && <InviteList rows={data.rows} now={now} canEdit={canEdit} onReset={setResetFor} />}
            {data.tab === "approve" && <ApprovalList rows={data.rows} now={now} />}
            {data.tab === "association" && <AssociationList rows={data.rows} now={now} />}
            {/* Pager: hides itself when everything fits on one page. */}
            <Pager page={page} pageSize={pageSize} total={data.total} onPage={(p) => go(mentorsHref(tab, q, p))} />
          </>
        )}
      </div>

      {/* Mobile: Invite mentor + Add mentor fixed above the footer tabs; spacer keeps the list clear. */}
      {canEdit && (
        <>
          <div className="lg:hidden h-16" aria-hidden="true" />
          <div className="lg:hidden fixed bottom-16 inset-x-0 z-20 bg-surface-card border-t border-border-subtle px-4 py-2">
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1 border-primary-container! text-primary-container!" onClick={() => setInviteOpen(true)}>
                Invite mentor
              </Button>
              <ButtonLink href={adminRoutes.addMentor} className="flex-1">
                Add mentor
              </ButtonLink>
            </div>
          </div>
        </>
      )}

      <InviteMentorModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onSent={() => {
          setInviteOpen(false);
          // The new invitation is on top of the Invite list (newest first).
          if (tab !== "invite" || q || page > 1) go(mentorsHref("invite", "", 1));
        }}
      />
      {/* Mounted only while open: closing drops the secret with the component. */}
      {resetFor && <ResetCredentialModal mentor={resetFor} onClose={() => setResetFor(null)} />}
    </div>
  );
}
