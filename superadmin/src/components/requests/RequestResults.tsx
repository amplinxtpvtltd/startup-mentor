/**
 * Inbox results for one tab (prototype `requests.html`, SA-01):
 *  - website (lg): a table in a white card; columns depend on the tab, then Status + Action;
 *  - mobile: one stacked card per request (bold first line, grey lines, status, full-width View).
 *
 * No hooks, so it renders on the server or inside the client inbox. Names and notes are
 * rendered as text (React escapes them). Rows arrive already sorted by the server
 * (pending first, then newest).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { RequestRow, RequestTab } from "@/lib/requests";
import { adminRoutes } from "@/lib/routes";
import { CHANGE_LABEL, capacityText, receivedAgo } from "./rules";

/** "Startup (Contact)": the startup and the person AmpliNxt deals with. */
function who(name: string, contact: string): string {
  return contact ? `${name} (${contact})` : name;
}

/** Small grey chips (focus areas of an offer). */
function Chips({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className="px-2.5 py-0.5 rounded-full bg-grey-bg text-grey-text text-label-sm">
          {item}
        </span>
      ))}
    </div>
  );
}

/** Status pill: offers use the offer statuses, everything else the request statuses (PRD §7). */
function RowStatus({ row }: { row: RequestRow }) {
  return row.kind === "offer_to_mentor" ? <StatusBadge kind="offer" status={row.status} /> : <StatusBadge kind="request" status={row.status} />;
}

/** The person or company the View link names for screen readers. */
function rowName(row: RequestRow): string {
  return row.kind === "offer_to_mentor" ? row.mentor.name : row.kind === "investor_intro" ? row.investor.name : row.startup.name;
}

/** "View" link to the request detail page (SA-02). */
function ViewLink({ row, full }: { row: RequestRow; full: boolean }) {
  return (
    <Link
      href={adminRoutes.request(row.id)}
      aria-label={`View request ${rowName(row)}`}
      className={`${full ? "w-full h-11" : "h-10"} px-4 rounded-lg border border-primary-container text-primary-container text-label-md inline-flex items-center justify-center hover:bg-primary-soft`}
    >
      View
    </Link>
  );
}

/** Column headings per tab (before Status and Action). */
const HEADINGS: Record<RequestTab, string[]> = {
  sessions: ["Startup", "Mentor", "Mentor capacity", "Agenda", "Received"],
  intros: ["Investor", "Startup", "Note", "Received"],
  offers: ["Mentor", "Startup", "Focus areas", "Mentor capacity", "Received"],
  reschedule: ["Startup", "Mentor", "Session", "Request", "Received"],
};

/** Table cells of one row, in the same order as HEADINGS. */
function cellsOf(row: RequestRow, now: number): ReactNode[] {
  const received = receivedAgo(row.receivedAt, now);
  switch (row.kind) {
    case "session":
      return [who(row.startup.name, row.contactName), row.mentor.name, capacityText(row.capacity.assigned, row.capacity.max), row.agenda, received];
    case "investor_intro":
      return [who(row.investor.name, row.firm), row.startup.name, row.note, received];
    case "offer_to_mentor":
      return [row.mentor.name, row.startup.name, <Chips key="focus" items={row.focusAreas} />, capacityText(row.capacity.assigned, row.capacity.max), received];
    case "reschedule_cancel":
      return [who(row.startup.name, row.contactName), row.mentor.name, row.sessionTitle, CHANGE_LABEL[row.change], received];
  }
}

/** Mobile card lines of one row (first line is the bold title). */
function cardLinesOf(row: RequestRow, now: number): ReactNode[] {
  const received = receivedAgo(row.receivedAt, now);
  switch (row.kind) {
    case "session":
      return [
        who(row.startup.name, row.contactName),
        `Mentor: ${row.mentor.name} · ${capacityText(row.capacity.assigned, row.capacity.max)}`,
        `Agenda: ${row.agenda}`,
        received,
      ];
    case "investor_intro":
      return [who(row.investor.name, row.firm), `Startup: ${row.startup.name}`, row.note, received];
    case "offer_to_mentor":
      return [
        row.mentor.name,
        `Startup: ${row.startup.name}`,
        <Chips key="focus" items={row.focusAreas} />,
        `${capacityText(row.capacity.assigned, row.capacity.max)} · ${received}`,
      ];
    case "reschedule_cancel":
      return [who(row.startup.name, row.contactName), `Mentor: ${row.mentor.name}`, `Session: ${row.sessionTitle}`, `${CHANGE_LABEL[row.change]} · ${received}`];
  }
}

export function RequestResults({ tab, rows, now, panelId }: { tab: RequestTab; rows: RequestRow[]; now: number; panelId: string }) {
  const headings = [...HEADINGS[tab], "Status", "Action"];
  return (
    <div id={panelId} role="tabpanel">
      {/* Website: table inside a white card. */}
      <div className="hidden lg:block bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-surface border-b border-border-subtle">
            <tr>
              {headings.map((heading, i) => (
                <th key={heading} scope="col" className={`px-4 py-3 text-label-sm text-text-caption font-semibold ${i === headings.length - 1 ? "text-right" : ""}`}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {rows.map((row) => (
              <tr key={row.id} className="animate-up">
                {cellsOf(row, now).map((cell, i) => (
                  <td key={i} className={`px-4 py-4 align-middle ${i === 0 ? "text-label-md text-text-heading" : "text-body-md text-on-surface-variant"}`}>
                    {cell}
                  </td>
                ))}
                <td className="px-4 py-4">
                  <RowStatus row={row} />
                </td>
                <td className="px-4 py-4 text-right">
                  <ViewLink row={row} full={false} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: one stacked card per request. */}
      <ul className="lg:hidden flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.id} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 flex flex-col gap-2 animate-up">
            {cardLinesOf(row, now).map((line, i) =>
              typeof line !== "string" ? (
                <div key={i}>{line}</div>
              ) : i === 0 ? (
                <h2 key={i} className="text-title text-text-heading">
                  {line}
                </h2>
              ) : (
                <p key={i} className="text-body-sm text-on-surface-variant">
                  {line}
                </p>
              ),
            )}
            <div>
              <RowStatus row={row} />
            </div>
            <ViewLink row={row} full />
          </li>
        ))}
      </ul>
    </div>
  );
}
