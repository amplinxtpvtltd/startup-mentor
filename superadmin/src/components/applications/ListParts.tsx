"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { MOBILE_CARD, TABLE_CARD, TH } from "./styles";

/**
 * Pieces every tab list shares:
 *  - ListTable: the website table (white card, column headings).
 *  - MobileList / MobileCard: the stacked cards on phones.
 *  - ListEmpty: the empty state in a white card.
 * Paging uses the shared `Pager` (`@/components/ui/Pager`).
 */

export function ListTable({ label, headings, children }: { label: string; headings: string[]; children: ReactNode }) {
  return (
    <section aria-label={label} className={TABLE_CARD}>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-border-subtle bg-surface">
            {headings.map((heading, i) => (
              <th key={heading} scope="col" className={`${TH} ${i === headings.length - 1 && heading === "Action" ? "text-right" : ""}`}>
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">{children}</tbody>
      </table>
    </section>
  );
}

export function MobileList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="lg:hidden mt-4 flex flex-col gap-3">
      {children}
    </section>
  );
}

/** One phone card: title (startup) with an optional badge on the right, then lines and the action. */
export function MobileCard({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <article className={MOBILE_CARD}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-title text-text-heading min-w-0 break-words">{title}</h2>
        {badge && <span className="shrink-0">{badge}</span>}
      </div>
      {children}
    </article>
  );
}

export function ListEmpty({ icon, title, description, action }: { icon: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <Card className="mt-5">
      <EmptyState icon={icon} title={title} description={description} action={action} />
    </Card>
  );
}
