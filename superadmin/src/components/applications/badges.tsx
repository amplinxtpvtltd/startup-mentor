/**
 * Status pills of the Applications screens. All of them use the shared `StatusBadge`
 * (labels and PRD §7 colours from `@/lib/status`); these wrappers only pick the kind and
 * the value for each place.
 */
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { FinalDecision, ReviewStatus, Round } from "@/lib/applications/types";

/** Application status (review statuses included: "Documents requested", "Rejected"). */
export function ApplicationStatusBadge({ status, className }: { status: ReviewStatus; className?: string }) {
  return <StatusBadge kind="review" status={status} className={className} />;
}

/** Final decision: "Pending" (amber) until decided, then the application status colour. */
export function DecisionBadge({ decision, className }: { decision: FinalDecision | null; className?: string }) {
  if (!decision) return <StatusBadge kind="request" status="pending" className={className} />;
  return <StatusBadge kind="application" status={decision} className={className} />;
}

/** Round state: Not scheduled (grey) · Scheduled (blue) · Attended (green). */
export function RoundBadge({ round }: { round: Round | null }) {
  return <StatusBadge kind="round" status={round ? round.state : "not_scheduled"} className="self-start" />;
}
