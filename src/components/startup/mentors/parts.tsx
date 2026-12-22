import { MODEL_BADGES } from "@/demo/startup/mentorsData"; // PROTOTYPE ONLY – remove before release: production gets the look from the app, the keys from the server
import type { EngagementModel } from "@/lib/startup/mentorTypes";

/** Two letters from a name ("Rahul Desai" -> "RD"): shown in a round tile, never a stock photo. */
export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** The Pro bono (green) / Paid (blue) / Equity (purple) badge (Startup PRD S-13). */
export function ModelBadge({ model }: { model: EngagementModel }) {
  const badge = MODEL_BADGES[model];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-sm ${badge.className}`}>
      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${badge.dotClassName}`} />
      {badge.label}
    </span>
  );
}
