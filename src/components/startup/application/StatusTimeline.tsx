import { Icon } from "@/components/ui/Icon";
import { formatDate, formatTime } from "@/lib/datetime";
import type { TimelineStep } from "@/lib/startup/application";

/**
 * "Track application" tab (PRD S-10): the vertical list of status changes with dates.
 * Done steps are green with a tick, the current step is blue, later steps are grey
 * with a clock and the words "Not reached yet" (so colour is never the only signal).
 */
export function StatusTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((step, index) => {
        const last = index === steps.length - 1;
        return (
          <li key={step.label} aria-current={step.state === "current" ? "step" : undefined} className={`relative flex gap-3 ${last ? "" : "pb-6"}`}>
            {/* Line down to the next step: green once this step is done. */}
            {!last && <span aria-hidden="true" className={`absolute left-4 top-8 bottom-0 w-0.5 ${step.state === "done" ? "bg-status-success" : "bg-border-subtle"}`} />}
            {step.state === "done" ? (
              <span className="relative z-10 w-8 h-8 rounded-full bg-status-success text-white flex items-center justify-center shrink-0">
                <Icon name="check" size={18} />
              </span>
            ) : step.state === "current" ? (
              <span className="relative z-10 w-8 h-8 rounded-full bg-primary-container text-on-primary flex items-center justify-center shrink-0 ring-4 ring-primary-container/15">
                <Icon name="radio_button_checked" size={18} />
              </span>
            ) : (
              <span className="relative z-10 w-8 h-8 rounded-full bg-surface-card border border-outline-variant text-outline flex items-center justify-center shrink-0">
                <Icon name="schedule" size={16} />
              </span>
            )}
            <div className="min-w-0 pt-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className={`text-label-md ${step.state === "upcoming" ? "text-text-caption" : step.state === "current" ? "text-primary-container" : "text-text-heading"}`}>
                  {step.label}
                </p>
                {step.at !== undefined && (
                  <p className="text-body-sm text-text-caption">
                    {formatDate(step.at)}, {formatTime(step.at)}
                  </p>
                )}
              </div>
              {step.note && <p className="text-body-sm text-text-caption mt-0.5">{step.note}</p>}
              {step.state === "upcoming" && <p className="text-body-sm text-text-caption mt-0.5">Not reached yet</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
