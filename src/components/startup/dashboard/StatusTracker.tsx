import { Icon } from "@/components/ui/Icon";

/**
 * The 6-stage application tracker (Startup PRD §4.2):
 * Registered > Submitted > Under review > Shortlisted > Decision > Onboarded.
 *
 * Stages before `current` are done (green tick), the current one is blue with a
 * ring, later ones are grey. On phones it is a vertical list with a line down
 * the side; from tablet up it is a row of six with a line between the circles.
 *
 * `stages` are fixed words plus an optional small note under each (a date, or "Current").
 */
export interface TrackerStage {
  label: string;
  note?: string;
}

export function StatusTracker({ stages, current }: { stages: TrackerStage[]; current: number }) {
  return (
    <ol className="flex flex-col sm:grid sm:grid-cols-6">
      {stages.map((stage, index) => {
        const state = index < current ? "done" : index === current ? "current" : "upcoming";
        const isLast = index === stages.length - 1;
        return (
          <li
            key={stage.label}
            aria-current={state === "current" ? "step" : undefined}
            className={`relative flex sm:flex-col items-start sm:items-center gap-3 sm:gap-2 sm:text-center ${isLast ? "" : "pb-5 sm:pb-0"}`}
          >
            {/* Line to the next stage: down the side on phones, across on wider screens */}
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute left-4 top-8 bottom-0 w-0.5 sm:left-1/2 sm:top-4 sm:bottom-auto sm:w-full sm:h-0.5 ${
                  index < current ? "bg-status-success" : "bg-border-subtle"
                }`}
              />
            )}
            {state === "done" ? (
              <span className="relative z-10 w-8 h-8 rounded-full bg-status-success text-white flex items-center justify-center shrink-0">
                <Icon name="check" size={18} />
              </span>
            ) : state === "current" ? (
              <span className="relative z-10 w-8 h-8 rounded-full bg-primary-container text-on-primary text-label-md flex items-center justify-center shrink-0 ring-4 ring-primary-container/15">
                {index + 1}
              </span>
            ) : (
              <span className="relative z-10 w-8 h-8 rounded-full bg-surface-card border border-outline-variant text-text-caption text-label-md flex items-center justify-center shrink-0">
                {index + 1}
              </span>
            )}
            <div className="min-w-0 pt-1 sm:pt-0">
              <p className={`text-label-md ${state === "current" ? "text-primary-container" : state === "done" ? "text-text-heading" : "text-text-caption"}`}>
                {stage.label}
              </p>
              {stage.note && (
                <p className={`text-body-sm ${state === "current" ? "text-status-warning font-semibold" : "text-text-caption"}`}>{stage.note}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
