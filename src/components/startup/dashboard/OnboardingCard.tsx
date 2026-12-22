import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import {
  ONBOARDING_DOC_NAMES,
  type OnboardingDocKey,
  type OnboardingProgress,
  type OnboardingStatus,
} from "@/lib/startup/onboarding";

/** How the card looks for each onboarding status: colours, icon, button, and steps done (of 4). */
const LOOKS: Record<
  OnboardingStatus,
  { title: string; accent: string; box: string; icon: string; button: string; buttonClass: string; done: number }
> = {
  "in-progress": {
    title: "You've been selected — complete onboarding",
    accent: "bg-primary-container",
    box: "bg-surface-container text-primary-container",
    icon: "how_to_reg",
    button: "Continue onboarding",
    buttonClass: "bg-primary-container hover:bg-primary-hover text-on-primary",
    done: 2,
  },
  pending: {
    title: "Documents submitted — AmpliNxt is checking them",
    accent: "bg-status-warning",
    box: "bg-warning-container text-status-warning",
    icon: "hourglass_top",
    button: "View onboarding",
    buttonClass: "bg-surface-container-low hover:bg-surface-container text-primary-container",
    done: 3,
  },
  rejected: {
    title: "Re-upload needed",
    accent: "bg-status-error",
    box: "bg-error-container text-status-error",
    icon: "error",
    button: "Fix and re-upload",
    buttonClass: "bg-status-error hover:opacity-90 text-white",
    done: 2,
  },
  verified: {
    title: "Onboarding complete",
    accent: "bg-status-success",
    box: "bg-status-success/10 text-status-success",
    icon: "verified",
    button: "View onboarding",
    buttonClass: "bg-surface-container-low hover:bg-surface-container text-primary-container",
    done: 4,
  },
};

/**
 * "Onboarding" card on the onboarded dashboard. It mirrors the progress saved by
 * the Onboarding page (Startup PRD S-11): a title, one line, a progress bar of
 * 4 steps and a button to the Onboarding page.
 */
export function OnboardingCard({ progress }: { progress: OnboardingProgress }) {
  const look = LOOKS[progress.status] ?? LOOKS["in-progress"]; // unknown status: treat as in progress

  // Which documents are still missing (names shown in the line of text).
  const missing = (Object.keys(ONBOARDING_DOC_NAMES) as OnboardingDocKey[])
    .filter((key) => !progress.uploads[key])
    .map((key) => ONBOARDING_DOC_NAMES[key]);

  const text =
    progress.status === "in-progress"
      ? missing.length
        ? `Still to upload: ${missing.join(" and ")}.`
        : "Both documents uploaded. Submit them for verification."
      : progress.status === "pending"
        ? "You will get an email when verification is done."
        : progress.status === "rejected"
          ? (progress.rejectReason ?? "AmpliNxt asked you to upload a document again.")
          : "Boot Camp, Mentors and Investor Connect are open.";

  return (
    <section className="relative bg-surface-card rounded-xl border border-border-subtle shadow-sm p-4 sm:p-6 overflow-hidden" aria-labelledby="onb-title">
      <span aria-hidden="true" className={`absolute left-0 top-0 bottom-0 w-1.5 ${look.accent}`} />
      <div className="pl-2 flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
          <span className={`hidden sm:flex w-12 h-12 rounded-full items-center justify-center shrink-0 ${look.box}`}>
            <Icon name={look.icon} size={24} filled />
          </span>
          <div className="min-w-0 flex-1">
            <span className="text-label-sm uppercase tracking-wider text-primary-container">Onboarding</span>
            <h3 id="onb-title" className="mt-1 text-title sm:text-headline-sm text-text-heading">
              {look.title}
            </h3>
            <p className={`mt-1 text-body-md ${progress.status === "rejected" ? "text-status-error" : "text-text-caption"}`}>{text}</p>
            {/* Progress: share of the 4 onboarding steps that are done */}
            <div className="mt-3 flex items-center gap-3 max-w-md">
              <div
                role="progressbar"
                aria-label="Onboarding progress"
                aria-valuemin={0}
                aria-valuemax={4}
                aria-valuenow={look.done}
                className="flex-1 h-2 rounded-full bg-surface-container-high overflow-hidden"
              >
                <div className="h-full rounded-full bg-linear-to-r from-gradient-start to-gradient-end transition-all" style={{ width: `${(look.done / 4) * 100}%` }} />
              </div>
              <span className="text-body-sm text-text-caption shrink-0">{look.done} of 4 done</span>
            </div>
          </div>
        </div>
        <Link
          href={startupRoutes.onboarding}
          className={`w-full lg:w-auto h-11 px-6 rounded-lg text-label-md flex items-center justify-center gap-2 shadow-sm transition-colors shrink-0 ${look.buttonClass}`}
        >
          {look.button}
          <Icon name="arrow_forward" size={18} />
        </Link>
      </div>
    </section>
  );
}
