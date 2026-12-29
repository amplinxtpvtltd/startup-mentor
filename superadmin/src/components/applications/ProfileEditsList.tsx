"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { daysAgo, startupWithFounder } from "@/lib/applications/display";
import type { Page, ProfileEditRow } from "@/lib/applications/types";
import { adminRoutes } from "@/lib/routes";
import { ListEmpty, ListTable, MobileCard, MobileList } from "./ListParts";
import { FULL, ROW_OUTLINE, ROW_PRIMARY, TD } from "./styles";

/**
 * Profile edits tab (Screen 14): website table Startup · Fields changed · Requested · Status ·
 * Action, phone cards. Pending → "Review" (blue), decided → "View"; both open the Profile edit
 * page. Pending rows come first (sorted on the server). No filters on this tab.
 */
export function ProfileEditsList({ list, now, searched }: { list: Page<ProfileEditRow>; now: number; searched: boolean }) {
  if (list.rows.length === 0) {
    return searched ? (
      <ListEmpty icon="search_off" title="No startups match your search." />
    ) : (
      <ListEmpty icon="edit_note" title="No profile edits to review." description="Change requests from startups appear here." />
    );
  }

  /** "Review" for pending edits, "View" for decided ones. */
  function link(row: ProfileEditRow, full: boolean) {
    const pending = row.status === "pending";
    return (
      <Link
        href={adminRoutes.profileEdit(row.id)}
        className={`${pending ? ROW_PRIMARY : ROW_OUTLINE} ${full ? FULL : ""}`}
        aria-label={`${pending ? "Review" : "View"} profile edit — ${row.startupName}`}
      >
        {pending ? "Review" : "View"}
      </Link>
    );
  }

  return (
    <>
      <ListTable label="Profile edits list" headings={["Startup", "Fields changed", "Requested", "Status", "Action"]}>
        {list.rows.map((row) => (
          <tr key={row.id} className="animate-up">
            <td className={`${TD} text-label-md text-text-heading`}>{startupWithFounder(row.startupName, row.founderName)}</td>
            <td className={`${TD} text-body-sm text-on-surface`}>{row.fields.join(", ")}</td>
            <td className={`${TD} text-body-sm text-on-surface-variant tabular-nums`}>{daysAgo(row.requestedAt, now)}</td>
            <td className={TD}>
              <StatusBadge kind="request" status={row.status} />
            </td>
            <td className={`${TD} text-right`}>{link(row, false)}</td>
          </tr>
        ))}
      </ListTable>

      <MobileList label="Profile edits list">
        {list.rows.map((row) => (
          <MobileCard key={row.id} title={startupWithFounder(row.startupName, row.founderName)} badge={<StatusBadge kind="request" status={row.status} />}>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              {row.fields.join(", ")} · {daysAgo(row.requestedAt, now)}
            </p>
            {link(row, true)}
          </MobileCard>
        ))}
      </MobileList>
    </>
  );
}
