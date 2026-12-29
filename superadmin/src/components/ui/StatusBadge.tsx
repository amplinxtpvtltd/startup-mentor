import { STATUS_MAPS, type StatusKind } from "@/lib/status";
import { Badge } from "./Badge";

/** Value type of one status kind ("pending" | "accepted" … for "request"). */
type StatusOf<K extends StatusKind> = keyof (typeof STATUS_MAPS)[K] & string;

/**
 * The status pill for any item, with the PRD §7 label and colour.
 *   <StatusBadge kind="application" status="under_review" />  →  amber "Under review"
 * An unknown value (new status added on the server first) shows as a grey pill
 * with the raw value, instead of crashing the page.
 */
export function StatusBadge<K extends StatusKind>({ kind, status, className }: { kind: K; status: StatusOf<K>; className?: string }) {
  const map = STATUS_MAPS[kind] as Record<string, { label: string; tone: Parameters<typeof Badge>[0]["tone"] }>;
  const entry = map[status] ?? { label: status, tone: "grey" as const };
  return (
    <Badge tone={entry.tone} className={className}>
      {entry.label}
    </Badge>
  );
}
