import { Icon } from "@/components/ui/Icon";

/**
 * "Where am I?" progress marker at the top of signup and reset screens (PRD §4.2).
 *
 * Phones: "Step 2 of 3 · Verify email" with a thin progress line.
 * Tablet / desktop: numbered circles with labels and connecting lines.
 * Finished steps show a green tick.
 *
 * `current` is 1-based. Only fixed words are passed in, never user input.
 */

/** Step names for each journey. */
export const STEP_FLOWS = {
  /** Email signup: three steps. */
  email: ["Account", "Verify email", "Verify phone"],
  /** Google signup: no email check, so two steps. */
  google: ["Account", "Verify phone"],
  /** The same two journeys while phone codes are switched off (no SMS provider yet). */
  emailNoPhone: ["Account", "Verify email"],
  googleNoPhone: ["Account"],
  /** Forgot password. */
  reset: ["Email", "Verify code", "New password"],
} as const;

export type StepFlow = keyof typeof STEP_FLOWS;

type StepState = "done" | "current" | "upcoming";

const LABEL_CLASS: Record<StepState, string> = {
  done: "text-text-heading",
  current: "text-primary-container font-semibold",
  upcoming: "text-text-caption",
};
const STATE_WORD: Record<StepState, string> = {
  done: "completed",
  current: "current step",
  upcoming: "not started",
};

function Circle({ state, number }: { state: StepState; number: number }) {
  if (state === "done") {
    return (
      <span className="w-7 h-7 rounded-full bg-status-success text-white flex items-center justify-center">
        <Icon name="check" size={16} />
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className="w-7 h-7 rounded-full bg-primary-container text-white text-label-md flex items-center justify-center ring-4 ring-primary-container/15">
        {number}
      </span>
    );
  }
  return (
    <span className="w-7 h-7 rounded-full bg-white border border-outline-variant text-text-caption text-label-md flex items-center justify-center">
      {number}
    </span>
  );
}

export function StepIndicator({
  flow,
  current,
  label = "Progress",
}: {
  flow: StepFlow;
  /** Current step number, starting at 1. `"last"` means the final step. */
  current: number | "last";
  /** Accessible name of the progress bar, e.g. "Signup progress". */
  label?: string;
}) {
  const steps = STEP_FLOWS[flow];
  const position = current === "last" ? steps.length : Math.min(Math.max(current, 1), steps.length);
  const percent = Math.round((position / steps.length) * 100);

  return (
    <nav aria-label={label} className="mb-6">
      {/* Phones: compact text and a progress line */}
      <div className="sm:hidden">
        <p className="text-label-sm uppercase tracking-wider text-text-caption mb-2">
          Step <span className="text-primary-container">{position}</span> of {steps.length} ·{" "}
          <span className="text-text-heading">{steps[position - 1]}</span>
        </p>
        <div className="h-1 rounded-full bg-border-subtle overflow-hidden">
          <div
            className="h-full rounded-full bg-linear-to-r from-gradient-start to-gradient-end"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Tablet / desktop: circles, labels and connectors */}
      <ol className="hidden sm:flex items-start justify-center">
        {steps.map((name, index) => {
          const number = index + 1;
          const state: StepState = number < position ? "done" : number === position ? "current" : "upcoming";
          return (
            <li key={name} className="contents">
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={`flex-1 h-0.5 mt-3.5 mx-1 rounded-full ${
                    number <= position ? "bg-status-success" : "bg-border-subtle"
                  }`}
                />
              )}
              <div
                className="flex flex-col items-center gap-1.5 w-24 text-center"
                aria-current={state === "current" ? "step" : undefined}
              >
                <Circle state={state} number={number} />
                <span className={`text-body-sm ${LABEL_CLASS[state]}`}>
                  {name}
                  <span className="sr-only"> ({STATE_WORD[state]})</span>
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
