"use client";

import type { UserStatusChange } from "@/lib/users/data";
import { daysAgoLabel, type UserListItem } from "@/lib/users/model";
import { Avatar, RolePill } from "./UserBadges";
import { initialsOf } from "@/lib/format";
import { RowMenu, type RowMenuItem } from "@/components/ui/RowMenu";
import { StatusBadge } from "@/components/ui/StatusBadge";

/**
 * The Users list for one page of results.
 * Website (≥1024 px): a table in a white card. Mobile: stacked cards. Same rows, same actions.
 *
 * Tick boxes and the "⋮" menu appear only for roles that may edit (`canEdit`).
 */
export function UsersTable({
  rows,
  selected,
  onToggle,
  onToggleAll,
  onChange,
  canEdit,
  busy,
  now,
}: {
  rows: UserListItem[];
  selected: ReadonlySet<string>;
  onToggle: (id: string, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
  onChange: (ids: string[], change: UserStatusChange) => void;
  canEdit: boolean;
  /** True while a change is being saved (menus are disabled to stop double actions). */
  busy: boolean;
  now: number;
}) {
  const allTicked = rows.length > 0 && rows.every((row) => selected.has(row.id));

  /** Menu entries for one row: View (when the role may open it) · Approve (when ready) · Unblock or Block. */
  function menuItems(row: UserListItem): RowMenuItem[] {
    const items: RowMenuItem[] = [];
    if (row.viewHref) items.push({ label: "View", icon: "visibility", href: row.viewHref });
    if (!canEdit || !row.canChange) return items;
    if (row.canApprove) items.push({ label: "Approve", icon: "check_circle", onSelect: () => onChange([row.id], "approve") });
    if (row.status === "blocked") items.push({ label: "Unblock", icon: "lock_open", onSelect: () => onChange([row.id], "unblock") });
    else items.push({ label: "Block", icon: "block", danger: true, onSelect: () => onChange([row.id], "block") });
    return items;
  }

  /** The "⋮" button, or nothing when the row has no entries for this role. */
  function menu(row: UserListItem) {
    const items = menuItems(row);
    return items.length ? <RowMenu label={`Actions for ${row.fullName}`} items={items} disabled={busy} /> : null;
  }

  /** Tick box of one row. */
  function tick(row: UserListItem) {
    return (
      <input
        type="checkbox"
        checked={selected.has(row.id)}
        onChange={(event) => onToggle(row.id, event.target.checked)}
        aria-label={`Select ${row.fullName}`}
        className="w-5 h-5 accent-primary-container cursor-pointer"
      />
    );
  }

  const th = "px-3 py-3 text-label-sm text-text-caption";

  return (
    <>
      {/* Website: table. No overflow clipping, so the row menu can open past the card edge. */}
      <section aria-label="Users" className="hidden lg:block mt-4 bg-surface-card rounded-xl border border-border-subtle shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border-subtle bg-surface">
              {canEdit && (
                <th scope="col" className="pl-4 pr-2 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={allTicked}
                    onChange={(event) => onToggleAll(event.target.checked)}
                    aria-label="Select all users on this page"
                    className="w-5 h-5 accent-primary-container cursor-pointer"
                  />
                </th>
              )}
              <th scope="col" className={th}>User</th>
              <th scope="col" className={th}>Role</th>
              <th scope="col" className={th}>Email</th>
              <th scope="col" className={th}>Cohort</th>
              <th scope="col" className={th}>Status</th>
              <th scope="col" className={th}>Joined</th>
              <th scope="col" className="px-3 py-3 w-14">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-surface/60 animate-up">
                {canEdit && <td className="pl-4 pr-2 py-3">{tick(row)}</td>}
                <td className="px-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar text={initialsOf(row.fullName) || "?"} />
                    <div className="min-w-0">
                      <p className="text-label-md text-text-heading truncate">{row.fullName}</p>
                      <p className="text-body-sm text-text-caption truncate">{row.organisation}</p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <RolePill role={row.role} />
                </td>
                <td className="px-3 py-3 text-body-sm text-on-surface-variant break-all">{row.email}</td>
                <td className="px-3 py-3 text-body-sm text-on-surface-variant whitespace-nowrap">{row.cohortName ?? "—"}</td>
                <td className="px-3 py-3">
                  <StatusBadge kind="user" status={row.status} />
                </td>
                <td className="px-3 py-3 text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">{daysAgoLabel(row.joinedAt, now)}</td>
                <td className="px-3 py-3 text-right">{menu(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Mobile: stacked cards (tick, name, organisation, email, menu; pills and joined below). */}
      <section aria-label="Users" className="lg:hidden mt-4 flex flex-col gap-3">
        {rows.map((row) => (
          <article key={row.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2 animate-up">
            <div className="flex items-start gap-3">
              {canEdit && <span className="pt-0.5">{tick(row)}</span>}
              <div className="min-w-0 flex-1">
                <h2 className="text-title text-text-heading truncate">{row.fullName}</h2>
                <p className="text-body-sm text-on-surface-variant truncate">{row.organisation}</p>
                <p className="text-body-sm text-on-surface-variant break-all">{row.email}</p>
              </div>
              {menu(row)}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <RolePill role={row.role} />
              <StatusBadge kind="user" status={row.status} />
              <span className="text-body-sm text-text-caption">
                {row.cohortName ? `${row.cohortName} · ` : ""}
                {daysAgoLabel(row.joinedAt, now)}
              </span>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}
