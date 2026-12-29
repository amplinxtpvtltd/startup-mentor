import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { formatDate } from "@/lib/datetime";
import type { Decision } from "@/lib/startup/application";
import { startupRoutes } from "@/lib/portal/routes";

/**
 * "Final decision" tab (PRD S-10). One of:
 *  - nothing published yet: a locked, muted card
 *  - Selected (green): button to Onboarding; text differs if onboarding is already complete
 *  - Waitlisted (amber)
 *  - Not selected (red) with the date the startup may apply again
 * Text only: no file or HTML from the server is rendered.
 */
export function DecisionPanel({ decision, startupName, onboarded }: { decision: Decision | null; startupName: string; onboarded: boolean }) {
  if (!decision) {
    return (
      <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-6 sm:p-10 text-center flex flex-col items-center">
        <span className="w-12 h-12 rounded-full bg-surface-card text-outline flex items-center justify-center mb-3">
          <Icon name="lock" size={24} />
        </span>
        <h2 className="text-title text-text-heading">Decision not published yet</h2>
        <p className="text-body-md text-text-caption mt-1 max-w-sm">It appears here after the selection rounds. You will also get an email.</p>
      </div>
    );
  }

  // Look per result: top bar, icon tile, pill, title.
  const look = {
    selected: { bar: "bg-status-success", tile: "bg-status-success/10 text-status-success", pill: "bg-status-success/10 text-status-success", icon: "verified", label: "Selected", title: `Congratulations, ${startupName} is selected` },
    waitlisted: { bar: "bg-status-warning", tile: "bg-warning-container text-status-warning", pill: "bg-warning-container text-status-warning", icon: "hourglass_top", label: "Waitlisted", title: `${startupName} is on the waitlist` },
    "not-selected": { bar: "bg-status-error", tile: "bg-error-container text-status-error", pill: "bg-error-container text-status-error", icon: "cancel", label: "Not selected", title: `${startupName} was not selected this time` },
  }[decision.result];

  const published = `Decision published on ${formatDate(decision.at)}. `;
  const body =
    decision.result === "selected"
      ? published + (onboarded ? "Onboarding is complete — Boot Camp, Mentors and Investor Connect are open." : "Complete onboarding to unlock Boot Camp, Mentors and Investor Connect.")
      : decision.result === "waitlisted"
        ? published + "AmpliNxt will email you if a place opens up."
        : published + (decision.reapplyAt ? `You can apply again from ${formatDate(decision.reapplyAt)}.` : "You will get an email with next steps.");

  return (
    <div className="relative bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-8 overflow-hidden">
      <span aria-hidden="true" className={`absolute top-0 inset-x-0 h-1 ${look.bar}`} />
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <span className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 ${look.tile}`}>
          <Icon name={look.icon} size={30} filled />
        </span>
        <div className="min-w-0 flex-1">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-sm ${look.pill}`}>
            <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current" />
            {look.label}
          </span>
          <h2 className="text-headline-sm text-text-heading mt-2">{look.title}</h2>
          <p className="text-body-md text-text-caption mt-1">{body}</p>
          {/* What AmpliNxt wrote with the decision */}
          {decision.reason && (
            <p className="text-body-md text-on-surface mt-2 break-words">
              <span className="text-label-md">{decision.result === "not-selected" ? "Reason: " : "Note from AmpliNxt: "}</span>
              {decision.reason}
            </p>
          )}
        </div>
        {decision.result === "selected" && (
          <ButtonLink href={startupRoutes.onboarding} className="shrink-0">
            {onboarded ? "View onboarding" : "Go to Onboarding"}
            <Icon name="arrow_forward" size={18} />
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
