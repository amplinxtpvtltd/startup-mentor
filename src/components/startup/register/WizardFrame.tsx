"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type MouseEvent, type ReactNode } from "react";
import { BrandMark } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { leaveWizard } from "@/lib/auth/api";
import { startupRoutes } from "@/lib/portal/routes";
import { WIZARD_STEP_COUNT } from "@/lib/startup/registration";
import { WizardStepper } from "./WizardStepper";

/** Page width of the step card and the bottom bar. */
const WIDTH = { "3xl": "max-w-3xl", "4xl": "max-w-4xl", "5xl": "max-w-5xl" } as const;

/**
 * The frame around every registration step (Startup PRD S-07): a top bar with the brand and the
 * autosave indicator, the stepper, the step's white card, and a fixed bottom bar with
 * Back · Save & exit · Next (the last step shows Submit).
 *
 * `form` is the id of the step's <form>; the Next button submits it from the bottom bar.
 * `saving` / `failed` drive the autosave indicator ("Saving…", "All changes saved", or a warning
 * when the latest changes could not be saved).
 *
 * `saveNow` saves the open answers. The frame waits for it before it follows a link to another step
 * (Back, stepper, Edit), so that step always shows the latest answers.
 */
export function WizardFrame({
  step,
  title,
  subtitle,
  form = "step-form",
  saving,
  failed = false,
  saveNow,
  errorSteps,
  nextLabel,
  nextBusy = false,
  width = "3xl",
  spaced = false,
  spaced6 = false,
  hideTitle = false,
  onSubmit,
  children,
}: {
  step: number;
  title: string;
  subtitle: string;
  form?: string;
  saving: boolean;
  failed?: boolean;
  saveNow?: () => Promise<boolean>;
  errorSteps?: number[];
  nextLabel?: string;
  nextBusy?: boolean;
  /** Width of the step card and the action bar. */
  width?: "3xl" | "4xl" | "5xl";
  /** Steps whose content is laid out with even 32px gaps (the card uses `space-y-8` and the title has no bottom margin). */
  spaced?: boolean;
  /** Same as `spaced`, with 24px gaps (`space-y-6`). */
  spaced6?: boolean;
  /** The step draws its own heading row (for example with a counter beside it). */
  hideTitle?: boolean;
  /**
   * Review screen only: renders a wide page without the white card, and the bottom bar's last button
   * runs this instead of submitting a form (it checks the whole application first).
   */
  onSubmit?: () => void;
  children: ReactNode;
}) {
  const last = step === WIZARD_STEP_COUNT;
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [exitFailed, setExitFailed] = useState(false);

  /** A click on a link to another step: save first, then open it. When saving fails the founder stays here. */
  async function saveThenFollow(event: MouseEvent) {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/startup/register"]');
    if (!link || !saveNow || event.ctrlKey || event.metaKey || event.shiftKey) return; // new tab: normal behaviour
    event.preventDefault();
    event.stopPropagation();
    if (await saveNow()) router.push(link.getAttribute("href") ?? startupRoutes.register);
  }

  /** "Save & exit": saves, logs out on this browser and opens the login page. The answers are there at the next login. */
  async function handleExit() {
    setLeaving(true);
    setExitFailed(false);
    try {
      if (!saveNow || (await saveNow())) {
        const { next } = await leaveWizard();
        window.location.assign(next);
        return; // keep the button busy while the login page loads
      }
    } catch {
      setExitFailed(true);
    }
    setLeaving(false);
  }

  return (
    <div className="contents" onClickCapture={saveThenFollow}>
      {/* Top bar: brand + autosave */}
      <header className="sticky top-0 z-40 bg-surface-card/95 backdrop-blur border-b border-border-subtle">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={32} />
            <span className="text-title text-text-heading truncate">AECO Collective</span>
          </div>
          <div className="flex items-center gap-1.5 text-body-sm text-text-caption shrink-0" aria-live="polite">
            {failed || exitFailed ? (
              <>
                <Icon name="cloud_off" size={18} className="text-status-error" />
                <span className="text-status-error">Not saved. Check your connection.</span>
              </>
            ) : (
              <>
                <Icon name={saving ? "sync" : "cloud_done"} size={18} filled className={saving ? "animate-spin" : "text-status-success"} />
                <span>{saving ? "Saving…" : "All changes saved"}</span>
              </>
            )}
          </div>
        </div>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3">
          <WizardStepper current={step} errorSteps={errorSteps} />
        </div>
      </header>

      <main className={`flex-1 w-full ${WIDTH[width]} mx-auto px-4 sm:px-6 pt-6 pb-32`}>
        {onSubmit ? (
          children
        ) : (
        <section className={`relative bg-surface-card rounded-xl shadow-sm p-5 sm:p-8 overflow-hidden ${spaced ? "space-y-8" : spaced6 ? "space-y-6" : ""}`}>
          <div aria-hidden="true" className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" />
          {!hideTitle && (
            <div className={spaced ? "mt-8" : spaced6 ? "mt-6" : "mb-6"}>
              <h1 className="text-headline-md text-text-heading">{title}</h1>
              <p className="text-body-md text-text-caption mt-1">{subtitle}</p>
            </div>
          )}
          {children}
        </section>
        )}
      </main>

      {/* Sticky action bar (PRD S-07: Back, Save & exit, Next) */}
      <footer className="fixed bottom-0 inset-x-0 z-40 bg-surface-card/95 backdrop-blur border-t border-border-subtle" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className={`${WIDTH[width]} mx-auto px-4 sm:px-6 h-[72px] flex items-center gap-2 sm:gap-3`}>
          {step === 1 ? (
            <button type="button" disabled className="h-11 px-3 sm:px-4 rounded-lg text-label-md text-text-caption bg-surface-container-low flex items-center gap-1 opacity-60 cursor-not-allowed">
              <Icon name="arrow_back" size={18} />
              <span>Back</span>
            </button>
          ) : (
            <Link href={startupRoutes.registerStep(step - 1)} className="h-11 px-3 sm:px-4 rounded-lg text-label-md text-primary-container hover:bg-surface-container-low flex items-center gap-1">
              <Icon name="arrow_back" size={18} />
              <span>Back</span>
            </Link>
          )}
          <button type="button" onClick={handleExit} disabled={leaving || nextBusy} className="h-11 px-3 sm:px-4 rounded-lg text-label-md text-secondary hover:bg-surface-container-low flex items-center ml-auto disabled:opacity-60">
            Save &amp; exit
          </button>
          <button
            type={onSubmit ? "button" : "submit"}
            form={onSubmit ? undefined : form}
            onClick={onSubmit}
            disabled={nextBusy}
            className={`h-11 ${onSubmit ? "px-4 gap-1.5" : "px-5 gap-1"} sm:px-6 rounded-lg text-label-md text-on-primary bg-primary-container hover:bg-primary-hover shadow-sm flex items-center transition active:scale-[0.99] disabled:opacity-60`}
          >
            {onSubmit && <Icon name="send" size={18} />}
            <span>
              {nextLabel ?? (last ? "Submit" : "Next")}
              {last && !nextLabel && <span className="hidden sm:inline"> application</span>}
            </span>
            {!onSubmit && <Icon name={last ? "send" : "arrow_forward"} size={18} />}
          </button>
        </div>
      </footer>
    </div>
  );
}
