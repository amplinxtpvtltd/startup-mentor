import Link from "next/link";
import { MiniTower } from "@/components/motion/SiteScene";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import { WIZARD_STEPS } from "@/lib/startup/registration";

/**
 * The 7-step progress marker at the top of the registration wizard (Startup PRD S-07).
 * Done steps and the current step are links (steps can be revisited); later steps are not clickable.
 * `errorSteps` marks steps with missing required data in red.
 *
 * Phones: "Step 1 of 7 · Basic details" and a progress line.
 * Tablet: numbered circles, only the current step shows its label.
 * Desktop: every label is shown.
 */
export function WizardStepper({ current, errorSteps = [] }: { current: number; errorSteps?: number[] }) {
  const count = WIZARD_STEPS.length;
  return (
    <nav aria-label="Registration progress">
      {/* Phones */}
      <div className="sm:hidden relative">
        <MiniTower step={current} total={count} />
        <p className="text-label-sm uppercase tracking-wider text-text-caption mb-2">
          Step <span className="text-primary-container">{current}</span> of {count} · <span className="text-text-heading">{WIZARD_STEPS[current - 1]}</span>
        </p>
        <div className="h-1 rounded-full bg-border-subtle overflow-hidden">
          <div className="h-full rounded-full bg-linear-to-r from-gradient-start to-gradient-end" style={{ width: `${Math.round((current / count) * 100)}%` }} />
        </div>
      </div>

      {/* Tablet / desktop */}
      <ol className="hidden sm:flex items-center justify-between lg:justify-start gap-1">
        {WIZARD_STEPS.map((label, index) => {
          const n = index + 1;
          const state = errorSteps.includes(n) && n !== current ? "error" : n < current ? "done" : n === current ? "current" : "upcoming";
          const inner = (
            <>
              {state === "done" && (
                <span className="w-6 h-6 rounded-full bg-status-success text-white flex items-center justify-center">
                  <Icon name="check" size={15} />
                </span>
              )}
              {state === "error" && (
                <span className="w-6 h-6 rounded-full bg-status-error text-white flex items-center justify-center">
                  <Icon name="priority_high" size={15} />
                </span>
              )}
              {state === "current" && <span className="w-6 h-6 rounded-full bg-primary-container text-white text-label-sm flex items-center justify-center ring-4 ring-primary-container/15">{n}</span>}
              {state === "upcoming" && <span className="w-6 h-6 rounded-full bg-white border border-outline-variant text-text-caption text-label-sm flex items-center justify-center">{n}</span>}
              <span
                className={`text-body-sm whitespace-nowrap ${
                  state === "current"
                    ? "text-primary-container font-semibold"
                    : `sr-only lg:not-sr-only ${state === "done" ? "text-text-heading" : state === "error" ? "text-status-error font-semibold" : "text-text-caption"}`
                }`}
              >
                {label}
              </span>
            </>
          );
          return (
            <li key={label} className="flex items-center shrink-0">
              {state === "upcoming" ? (
                <span title={label} className="flex items-center gap-1.5 px-1 py-1.5 rounded-lg">
                  {inner}
                </span>
              ) : (
                <Link
                  href={startupRoutes.registerStep(n)}
                  title={label}
                  aria-current={state === "current" ? "step" : undefined}
                  aria-label={state === "error" ? `${label} (needs attention)` : undefined}
                  className="flex items-center gap-1.5 px-1 py-1.5 rounded-lg hover:bg-surface-container-low transition-colors"
                >
                  {inner}
                </Link>
              )}
              {n < count && <Icon name="chevron_right" size={16} className="text-outline-variant shrink-0" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
