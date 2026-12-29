"use client";

import { useState, useTransition } from "react";
import { changeUsersStatusAction, exportUsersCsvAction } from "@/app/(panel)/users/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Pager } from "@/components/ui/Pager";
import { SearchBox } from "@/components/ui/SearchBox";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { adminRoutes } from "@/lib/routes";
import { USER_STATUS } from "@/lib/status";
import type { UserStatusChange } from "@/lib/users/data";
import {
  type CohortOption,
  PAGE_SIZES,
  type PageSize,
  SEARCH_MAX,
  USER_ROLE,
  USER_ROLES,
  USER_SORTS,
  USER_STATUSES,
  type UserListItem,
  type UserRole,
  type UsersQuery,
  usersQueryString,
  type UserSummary,
  type UserTabCounts,
} from "@/lib/users/model";
import { AddUserModal } from "./AddUserModal";
import { useAddressNav } from "./useAddressNav";
import { UsersTable } from "./UsersTable";

/** Words for the toast after a change ("2 users are now blocked."). */
const CHANGE_WORD: Record<UserStatusChange, string> = { approve: "active", block: "blocked", unblock: "active" };
/** Shown when nothing changed, so nobody thinks it worked. */
const NO_CHANGE: Record<UserStatusChange, string> = {
  approve: "Nothing was approved. Only mentors who submitted their onboarding and waiting investors can be approved.",
  block: "Nobody was blocked. They are already blocked, or you may not change them.",
  unblock: "Nobody was unblocked. They are not blocked, or you may not change them.",
};

/**
 * Users screen body (client): count cards, role tabs, toolbar, bulk bar, list, pager, Add user.
 *
 * Every filter change writes the address; the server page then sends the new rows.
 * Ticked rows are remembered for the current address only (a new filter or page clears them).
 */
export function UsersView({
  query,
  rows,
  total,
  tabCounts,
  summary,
  cohorts,
  canEdit,
  canAddInvestor,
  canOpenApplications,
  now,
}: {
  query: UsersQuery;
  rows: UserListItem[];
  total: number;
  tabCounts: UserTabCounts;
  summary: UserSummary;
  cohorts: CohortOption[];
  canEdit: boolean;
  canAddInvestor: boolean;
  canOpenApplications: boolean;
  now: number;
}) {
  const { showToast } = useToast();
  const { go, pending: navigating } = useAddressNav(adminRoutes.users);
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  // Ticks belong to one address: when the address changes, the old ticks no longer count.
  const addressKey = usersQueryString(query);
  const [ticks, setTicks] = useState<{ key: string; ids: string[] }>({ key: addressKey, ids: [] });
  const selectedIds = ticks.key === addressKey ? ticks.ids.filter((id) => rows.some((r) => r.id === id)) : [];
  const selected = new Set(selectedIds);
  const setSelected = (ids: string[]) => setTicks({ key: addressKey, ids });

  /** Applies a filter change; any change except paging goes back to page 1. */
  function update(change: Partial<UsersQuery>) {
    const next: UsersQuery = { ...query, page: 1, ...change };
    setError(null);
    go(usersQueryString(next));
  }

  /** Approve / Block / Unblock on the server, then a toast. The list refreshes from the server. */
  function changeStatus(ids: string[], change: UserStatusChange) {
    setError(null);
    startSaving(async () => {
      const result = await changeUsersStatusAction(ids, change);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSelected([]);
      const { changed, skipped } = result.data;
      if (changed === 0) {
        setError(NO_CHANGE[change]);
        return;
      }
      const main = `${changed} ${changed === 1 ? "user is" : "users are"} now ${CHANGE_WORD[change]}.`;
      showToast(skipped > 0 ? `${main} ${skipped} skipped (this action does not apply to them).` : main);
    });
  }

  /** Export CSV: the server builds the file (and logs the export); the browser only saves it. */
  function exportCsv() {
    setError(null);
    startSaving(async () => {
      const result = await exportUsersCsvAction(selectedIds);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      // "\uFEFF" lets Excel read names with accents correctly (UTF-8 marker).
      const url = URL.createObjectURL(new Blob(["\uFEFF", result.data.csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = result.data.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast(`${result.data.count} ${result.data.count === 1 ? "user" : "users"} exported.`);
    });
  }

  // Count cards: a click sets the filter (prototype). Counts are over all users.
  const cards: Array<{ label: string; value: string; icon: string; apply: Partial<UsersQuery> }> = [
    { label: "Total users", value: String(summary.total), icon: "group", apply: { role: null, status: null } },
    { label: "Startups", value: String(summary.startups), icon: USER_ROLE.startup.icon, apply: { role: "startup", status: null } },
    { label: "Mentors", value: String(summary.mentors), icon: USER_ROLE.mentor.icon, apply: { role: "mentor", status: null } },
    { label: "Investors", value: String(summary.investors), icon: USER_ROLE.investor.icon, apply: { role: "investor", status: null } },
    { label: "Pending · Blocked", value: `${summary.pending} · ${summary.blocked}`, icon: "pending_actions", apply: { role: null, status: "pending" } },
  ];

  const tabItems = [
    { value: "all" as const, label: "All", count: tabCounts.all },
    ...USER_ROLES.map((role) => ({ value: role, label: USER_ROLE[role].plural, count: tabCounts[role] })),
  ];
  const selectClass = "h-11 px-3 rounded-lg border border-outline-variant bg-surface-card text-body-md focus:outline-hidden focus:border-primary-container min-w-0";
  const bulkButton = "h-11 sm:h-9 px-4 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md disabled:opacity-60";

  return (
    <div className="max-w-6xl">
      {/* Title + "Add user" (website: top right; mobile: fixed bar at the bottom). */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Users</h1>
          <p className="text-body-md text-on-surface-variant mt-1">Every startup, mentor and investor in one list. Search, filter, approve or block.</p>
        </div>
        {canEdit && (
          <Button icon="person_add" className="hidden lg:inline-flex shrink-0" onClick={() => setAddOpen(true)}>
            Add user
          </Button>
        )}
      </div>

      {/* Count cards. */}
      <section aria-label="User counts" className="mt-5 grid grid-cols-2 lg:grid-cols-5 gap-3">
        {cards.map((card, index) => (
          <button
            key={card.label}
            type="button"
            onClick={() => update(card.apply)}
            className={`text-left bg-surface-card rounded-xl border border-border-subtle p-4 hover:border-primary-container flex items-center gap-3 ${index === 4 ? "col-span-2 lg:col-span-1" : ""}`}
          >
            <span className="w-10 h-10 rounded-lg bg-primary-soft text-primary-container flex items-center justify-center shrink-0">
              <Icon name={card.icon} size={22} />
            </span>
            <span className="min-w-0">
              <span className="block text-headline-sm text-text-heading tabular-nums">{card.value}</span>
              <span className="block text-body-sm text-on-surface-variant truncate">{card.label}</span>
            </span>
          </button>
        ))}
      </section>

      {/* Role tabs (counts follow search, status and cohort). */}
      <div className="mt-5">
        <Tabs label="User roles" items={tabItems} value={query.role ?? "all"} onChange={(v) => update({ role: v === "all" ? null : (v as UserRole) })} panelId="users-panel" />
      </div>

      <div id="users-panel" role="tabpanel" aria-busy={navigating} className={navigating ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {/* Toolbar: search · status · cohort · sort. */}
        <div className="mt-4 flex flex-col lg:flex-row gap-3">
          <SearchBox className="flex-1" value={query.q} onSearch={(q) => update({ q })} label="Search users" placeholder="Search name, email or organisation" maxLength={SEARCH_MAX} />
          <div className="grid grid-cols-3 lg:flex gap-3">
            <select aria-label="Status" className={selectClass} value={query.status ?? ""} onChange={(e) => update({ status: (USER_STATUSES as readonly string[]).includes(e.target.value) ? (e.target.value as UsersQuery["status"]) : null })}>
              <option value="">All status</option>
              {USER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {USER_STATUS[s].label}
                </option>
              ))}
            </select>
            <select aria-label="Cohort" className={selectClass} value={query.cohort ?? ""} onChange={(e) => update({ cohort: e.target.value || null })}>
              <option value="">All cohorts</option>
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select aria-label="Sort" className={selectClass} value={query.sort} onChange={(e) => update({ sort: e.target.value as UsersQuery["sort"] })}>
              {USER_SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && <Alert className="mt-4 mb-0">{error}</Alert>}

        {/* Bulk bar: shown while rows are ticked. */}
        {canEdit && selectedIds.length > 0 && (
          <div className="mt-4 rounded-lg bg-primary-soft border border-primary-container/20 px-4 py-3 flex flex-wrap items-center gap-2 sm:gap-3 animate-down">
            <p className="text-label-md text-primary-container mr-auto" aria-live="polite">
              {selectedIds.length} {selectedIds.length === 1 ? "user" : "users"} selected
            </p>
            <Button className="sm:h-9! px-4" disabled={saving} onClick={() => changeStatus(selectedIds, "approve")}>
              Approve
            </Button>
            <button type="button" className={bulkButton} disabled={saving} onClick={() => changeStatus(selectedIds, "block")}>
              Block
            </button>
            <button type="button" className={bulkButton} disabled={saving} onClick={() => changeStatus(selectedIds, "unblock")}>
              Unblock
            </button>
            <button type="button" className={bulkButton} disabled={saving} onClick={exportCsv}>
              Export CSV
            </button>
            <button type="button" className="h-11 sm:h-9 px-3 rounded-lg text-label-md text-primary-container hover:bg-primary-soft" onClick={() => setSelected([])}>
              Clear
            </button>
          </div>
        )}

        {rows.length === 0 ? (
          <div className="mt-4 bg-surface-card rounded-xl border border-border-subtle">
            <EmptyState icon="person_search" title="No users found." description="Try a different search or clear the filters." />
          </div>
        ) : (
          <>
            <UsersTable
              rows={rows}
              selected={selected}
              onToggle={(id, on) => setSelected(on ? [...selectedIds, id] : selectedIds.filter((x) => x !== id))}
              onToggleAll={(on) => setSelected(on ? rows.map((r) => r.id) : [])}
              onChange={changeStatus}
              canEdit={canEdit}
              busy={saving}
              now={now}
            />
            <Pager
              page={query.page}
              pageSize={query.size}
              total={total}
              sizes={PAGE_SIZES}
              onPage={(page) => update({ page })}
              onSize={(size) => update({ size: size as PageSize })}
            />
          </>
        )}
      </div>

      {/* Mobile: "Add user" fixed above the footer tabs; the spacer keeps the last row clear of it. */}
      {canEdit && (
        <>
          <div className="lg:hidden h-16" aria-hidden="true" />
          <div className="lg:hidden fixed bottom-16 inset-x-0 z-20 bg-surface-card border-t border-border-subtle px-4 py-2">
            <Button className="w-full" onClick={() => setAddOpen(true)}>
              Add user
            </Button>
          </div>
        </>
      )}

      <AddUserModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onInvestorAdded={() => update({ role: "investor", status: null, sort: "new", q: "" })}
        canAddInvestor={canAddInvestor}
        canOpenApplications={canOpenApplications}
      />
    </div>
  );
}
