"use client";

/**
 * Team and roles tab (SA-19; prototype `reports-settings.html`, Screen 27). Super Admin only.
 *
 * Website: table Name · Email · Role · Status (Active green · Invited amber · Deactivated grey) · ⋮ menu.
 * Mobile: cards with the same menu, and "Add team member" fixed above the footer tabs.
 * ⋮ menu: "Change role" · "Resend invitation" (Invited only) · "Deactivate" (confirm first)
 * or "Activate" (Deactivated only). Your own row has no menu: nobody changes their own role or
 * access (the server refuses it too), so there is always an active Super Admin.
 *
 * Nothing is saved in the browser: each action calls a server action, then the page
 * re-renders with the server's list.
 */
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { resendInvitationAction, setTeamMemberActiveAction } from "@/app/(panel)/reports-settings/team-actions";
import { RowMenu, type RowMenuItem } from "@/components/ui/RowMenu";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ROLE_LABEL } from "@/lib/auth/rbac";
import type { TeamMember } from "@/lib/reports/team";
import { DeactivateModal, InviteModal, RoleModal } from "./TeamDialogs";
import { initialsOf } from "@/lib/format";
import { TEAM_STATUS } from "@/lib/status";
import { TAB_HINTS } from "./reportRules";

const ADD_BTN = "h-11 px-5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md whitespace-nowrap";

export function TeamTab({ members, selfId }: { members: TeamMember[]; selfId: string }) {
  const { showToast } = useToast();
  const [, startTransition] = useTransition();
  // Which pop-up is open, and for whom.
  const [inviteOpen, setInviteOpen] = useState(false);
  const [roleFor, setRoleFor] = useState<TeamMember | null>(null);
  const [deactivateFor, setDeactivateFor] = useState<TeamMember | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Runs a one-click row action (no pop-up): toast on success, alert on failure. */
  function run(action: () => Promise<{ ok: boolean; message?: string }>, success: string) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) showToast(success);
      else setError(result.message ?? null);
    });
  }

  /** The ⋮ menu items for one member (never shown on your own row). */
  function menuItems(m: TeamMember): RowMenuItem[] {
    const items: RowMenuItem[] = [{ label: "Change role", onSelect: () => setRoleFor(m) }];
    if (m.status === "invited") {
      items.push({ label: "Resend invitation", onSelect: () => run(() => resendInvitationAction(m.id), `Invitation sent again to ${m.email}.`) });
    }
    items.push(
      m.status === "deactivated"
        ? { label: "Activate", onSelect: () => run(() => setTeamMemberActiveAction(m.id, true), `${m.fullName} is active again.`) }
        : { label: "Deactivate", danger: true, onSelect: () => setDeactivateFor(m) },
    );
    return items;
  }

  const nameOf = (m: TeamMember) => (m.id === selfId ? `${m.fullName} (you)` : m.fullName);

  return (
    <div>
      {/* Hint line + "Add team member" on the right (website). */}
      <div className="flex items-start justify-between gap-4 mt-3">
        <p className="text-label-md lg:text-body-md text-primary-container">{TAB_HINTS.team}</p>
        <button type="button" onClick={() => setInviteOpen(true)} className={`hidden lg:inline-flex items-center justify-center shrink-0 ${ADD_BTN}`}>
          Add team member
        </button>
      </div>

      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}

      {members.length === 0 ? (
        <div className="mt-5 bg-surface-card rounded-xl border border-border-subtle">
          <EmptyState icon="group" title="No team members yet." description="Add a team member to get started." />
        </div>
      ) : (
        <>
          {/* Website: table. overflow-visible so the ⋮ menu is not cut off. */}
          <section aria-label="Team members" className="hidden lg:block mt-5 bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-visible">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle bg-surface">
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Name</th>
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Email</th>
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Role</th>
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption">Status</th>
                  <th scope="col" className="px-4 py-3 text-label-sm text-text-caption text-right">
                    <span className="sr-only">Actions</span>
                    <span aria-hidden="true">⋮</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {members.map((m) => (
                  <tr key={m.id} className="animate-up">
                    <td className="px-4 py-4 text-label-md text-text-heading">{nameOf(m)}</td>
                    <td className="px-4 py-4 text-body-sm text-on-surface-variant break-all">{m.email}</td>
                    <td className="px-4 py-4 text-body-sm text-on-surface">{ROLE_LABEL[m.role]}</td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <StatusBadge kind="team" status={m.status} />
                    </td>
                    <td className="px-4 py-2 text-right">{m.id !== selfId && <RowMenu label={`Actions for ${m.fullName}`} items={menuItems(m)} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Mobile: cards with avatar initials and the same menu. */}
          <section aria-label="Team members" className="lg:hidden mt-4 flex flex-col gap-3">
            {members.map((m) => (
              <article key={m.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex items-start gap-3 animate-up">
                <div aria-hidden="true" className="w-10 h-10 rounded-full bg-primary-container text-on-primary text-label-md flex items-center justify-center shrink-0">
                  {initialsOf(m.fullName)}
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <h2 className="text-title text-text-heading">{nameOf(m)}</h2>
                  <p className="text-body-sm text-on-surface-variant break-all">{m.email}</p>
                  <p className="text-body-sm text-on-surface">
                    {ROLE_LABEL[m.role]} · {TEAM_STATUS[m.status].label}
                  </p>
                </div>
                {m.id !== selfId && <RowMenu label={`Actions for ${m.fullName}`} items={menuItems(m)} className="-mr-2 -mt-2 shrink-0" />}
              </article>
            ))}
          </section>
        </>
      )}

      {/* Mobile: main action fixed above the footer tabs; the spacer keeps the last card visible. */}
      <div className="lg:hidden h-16" aria-hidden="true" />
      <div className="lg:hidden fixed bottom-16 inset-x-0 z-20 bg-surface-card border-t border-border-subtle px-4 py-2">
        <button type="button" onClick={() => setInviteOpen(true)} className={`w-full ${ADD_BTN}`}>
          Add team member
        </button>
      </div>

      <InviteModal open={inviteOpen} members={members} onClose={() => setInviteOpen(false)} />
      <RoleModal member={roleFor} onClose={() => setRoleFor(null)} />
      <DeactivateModal member={deactivateFor} onClose={() => setDeactivateFor(null)} />
    </div>
  );
}
