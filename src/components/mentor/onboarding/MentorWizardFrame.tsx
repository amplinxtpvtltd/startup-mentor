"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { logOut } from "@/components/portal/LogoutButton";
import { MiniTower, WizardScene } from "@/components/motion/SiteScene";
import { BrandMark } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { currentTime } from "@/lib/datetime";
import { ONBOARDING_STEPS, onboardingStepHref } from "@/lib/mentor/onboarding";
import { mentorRoutes } from "@/lib/portal/routes";

/** "just now", "12s ago", "3 min ago" for the autosave chip. */
function savedAgo(savedAt: number, now: number): string {
  const seconds = Math.round((now - savedAt) / 1000);
  return seconds < 10 ? "just now" : seconds < 60 ? `${seconds}s ago` : `${Math.floor(seconds / 60)} min ago`;
}

/**
 * The 7-step progress marker (Mentor PRD M-06 to M-14). Done steps and the current step are links (steps can
 * be revisited); later steps are not clickable. Steps in `errorSteps` show red.
 * Phones: "Step 1 of 7 · Personal" and a progress line. Tablet: numbered circles, only the current one has its label.
 * Desktop: every label is shown.
 */
export function MentorStepper({ current, errorSteps = [] }: { current: number; errorSteps?: number[] }) {
  const count = ONBOARDING_STEPS.length;
  return (
    <nav aria-label="Onboarding progress">
      <div className="sm:hidden relative">
        <MiniTower step={current} total={count} />
        <p className="flex items-center gap-1.5 text-label-sm uppercase tracking-wider text-text-caption mb-2">
          Step <span className="text-primary-container">{current}</span> of {count} · <span className="text-text-heading">{ONBOARDING_STEPS[current - 1]}</span>
          {errorSteps.includes(current) && <span role="img" aria-label="needs attention" className="w-2 h-2 rounded-full bg-status-error" />}
        </p>
        <div className="h-1 rounded-full bg-border-subtle overflow-hidden">
          <div className="h-full rounded-full bg-linear-to-r from-gradient-start to-gradient-end" style={{ width: `${Math.round((current / count) * 100)}%` }} />
        </div>
      </div>
      <ol className="hidden sm:flex items-center justify-between gap-1">
        {ONBOARDING_STEPS.map((label, index) => {
          const n = index + 1;
          const state = n < current ? "done" : n === current ? "current" : "upcoming";
          const hasError = errorSteps.includes(n);
          const circle =
            hasError && state !== "current" ? (
              <span className="w-6 h-6 rounded-full bg-status-error text-white flex items-center justify-center">
                <Icon name="priority_high" size={15} />
              </span>
            ) : state === "done" ? (
              <span className="w-6 h-6 rounded-full bg-status-success text-white flex items-center justify-center">
                <Icon name="check" size={15} />
              </span>
            ) : state === "current" ? (
              <span className="relative w-6 h-6 rounded-full bg-primary-container text-white text-label-sm flex items-center justify-center ring-4 ring-primary-container/15">
                {n}
                {hasError && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-status-error ring-2 ring-white" />}
              </span>
            ) : (
              <span className="w-6 h-6 rounded-full bg-white border border-outline-variant text-text-caption text-label-sm flex items-center justify-center">{n}</span>
            );
          const labelClass = state === "current" ? "text-primary-container font-semibold" : `sr-only lg:not-sr-only ${hasError ? "text-status-error font-semibold" : state === "done" ? "text-text-heading" : "text-text-caption"}`;
          const inner = (
            <>
              {circle}
              <span className={`text-body-sm whitespace-nowrap ${labelClass}`}>{label}</span>
              {hasError && <span className="sr-only"> (needs attention)</span>}
            </>
          );
          return (
            <li key={label} className="flex items-center shrink-0">
              {state === "upcoming" ? (
                <span title={label} className="flex items-center gap-1.5 px-1 py-1.5 rounded-lg">
                  {inner}
                </span>
              ) : (
                <Link href={onboardingStepHref(n)} title={label} aria-current={state === "current" ? "step" : undefined} className="flex items-center gap-1.5 px-1 py-1.5 rounded-lg hover:bg-surface-container-low transition-colors">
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

/** The autosave chip ("Saved · 2 min ago", "Not saved yet" before the first save, or a warning when a save failed). It refreshes every 15 seconds so "x min ago" stays right. */
export function AutosaveChip({ saving, savedAt, failed = false, mobile = false }: { saving: boolean; savedAt: number | null; failed?: boolean; mobile?: boolean }) {
  const [now, setNow] = useState(() => currentTime());
  useEffect(() => {
    const timer = setInterval(() => setNow(currentTime()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const icon = <Icon name={saving ? "sync" : failed ? "cloud_off" : "cloud_done"} size={16} filled className={saving ? "animate-spin" : ""} />;
  const tone = failed && !saving ? "bg-error-container text-status-error" : "bg-surface-container-low text-secondary";
  if (mobile) {
    return (
      <div className={`sm:hidden flex items-center gap-1 px-2 py-1 rounded-full text-label-sm shrink-0 ${tone}`} aria-hidden="true">
        {icon}
        <span>{failed ? "Not saved" : savedAt ? "Saved" : "Not saved yet"}</span>
      </div>
    );
  }
  return (
    <div className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-body-sm ${tone}`} aria-live="polite">
      {icon}
      <span>{saving ? "Saving…" : failed ? "Not saved. Check your connection." : savedAt ? `Saved · ${savedAgo(savedAt, now)}` : "Not saved yet"}</span>
    </div>
  );
}

/**
 * The frame around every Mentor onboarding step: top bar (✕ and the page title on phones, brand + Mentor badge
 * on larger screens), the stepper, an optional error summary, the step's white card, and a fixed bottom bar with
 * Back · Save & exit · Next. `form` is the id of the step's <form>; Next submits it.
 *
 * `saveNow` saves the open answers. The frame waits for it before it follows a link to another step and before
 * "Save & exit", which then logs out: a mentor who is not approved yet has no other page to go to.
 */
export function MentorWizardFrame({
  step,
  title,
  mobileTitle,
  subtitle,
  form = "step-form",
  saving,
  savedAt,
  failed = false,
  saveNow,
  errorCount = 0,
  errorSteps,
  backHref,
  nextLabel = "Next",
  nextIcon = "arrow_forward",
  nextBusy = false,
  hideCardHeader = false,
  bare = false,
  wide = false,
  nextContent,
  onNext,
  above,
  children,
}: {
  step: number;
  title: string;
  mobileTitle: string;
  subtitle: string;
  form?: string;
  saving: boolean;
  savedAt: number | null;
  /** The last save did not go through. */
  failed?: boolean;
  saveNow?: () => Promise<boolean>;
  errorCount?: number;
  errorSteps?: number[];
  backHref?: string;
  nextLabel?: string;
  nextIcon?: string;
  nextBusy?: boolean;
  /** The step draws its own heading row. */
  hideCardHeader?: boolean;
  /** No white card around the content: the step lays out its own sections (Download & sign). */
  bare?: boolean;
  /** The bottom bar's last button runs this instead of submitting a form (the step checks several things first). */
  onNext?: () => void;
  /** Page width: 3xl (default) or 5xl for steps with two columns (Upload & submit). */
  wide?: boolean;
  /** Replaces the last button's words and icon (for example "Submit for approval" or "Submitting…"). */
  nextContent?: ReactNode;
  /** Content above the heading (bare layout only), for example a summary of missing items. */
  above?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [exitFailed, setExitFailed] = useState(false);
  const notSaved = failed || exitFailed;

  /** A click on a link to another step: save first, then open it. When saving fails the mentor stays here. */
  async function saveThenFollow(event: MouseEvent) {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/mentor/onboarding/"]');
    if (!link || !saveNow || event.ctrlKey || event.metaKey || event.shiftKey) return; // new tab: normal behaviour
    event.preventDefault();
    event.stopPropagation();
    if (await saveNow()) router.push(link.getAttribute("href") ?? mentorRoutes.onboarding);
  }

  /** "Save & exit": saves, logs out on this browser and opens the login page. The answers are there at the next login. */
  async function saveAndExit() {
    setLeaving(true);
    setExitFailed(false);
    try {
      if (!saveNow || (await saveNow())) return await logOut("mentor"); // the button stays busy while the login page loads
    } catch {
      setExitFailed(true);
    }
    setLeaving(false);
  }

  return (
    <div onClickCapture={saveThenFollow} className="isolate bg-surface font-sans text-body-md text-on-surface antialiased min-h-screen flex flex-col">
      <WizardScene name="mentor-onboarding" step={step} total={ONBOARDING_STEPS.length} />
      {/* Top bar. Phones: ✕ (save & exit), page title, "Saved". Larger: brand + Mentor badge, "Save & exit". */}
      <header className="sticky top-0 z-40 bg-surface-card/95 backdrop-blur border-b border-border-subtle">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button type="button" disabled={leaving} onClick={() => void saveAndExit()} aria-label="Save and exit" className="sm:hidden w-10 h-10 -ml-2 rounded-lg flex items-center justify-center text-on-surface hover:bg-surface-container-low disabled:opacity-60">
            <Icon name="close" size={24} />
          </button>
          <span className="sm:hidden flex-1 text-center text-title text-text-heading truncate">{mobileTitle}</span>
          <div className="hidden sm:flex items-center gap-2.5 min-w-0">
            <BrandMark size={32} />
            <span className="text-title text-text-heading truncate">AECO Collective</span>
            <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-label-sm uppercase tracking-wider">Mentor</span>
          </div>
          <AutosaveChip saving={saving} savedAt={savedAt} failed={notSaved} mobile />
          <button type="button" disabled={leaving} onClick={() => void saveAndExit()} className="hidden sm:inline-flex text-label-md text-secondary hover:text-primary hover:underline disabled:opacity-60">
            Save &amp; exit
          </button>
        </div>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3">
          <MentorStepper current={step} errorSteps={errorSteps ?? (errorCount > 0 ? [step] : undefined)} />
        </div>
      </header>

      <main className={`flex-1 w-full ${wide ? "max-w-5xl" : "max-w-3xl"} mx-auto px-4 sm:px-6 pt-6 ${bare ? "pb-32 space-y-5" : "pb-24"}`}>
        {/* Error summary: shown when Next finds problems */}
        {errorCount > 0 && (
          <div role="alert" className={`${bare ? "" : "mb-4 "}p-3.5 rounded-xl bg-error-container/60 flex items-center gap-2.5`}>
            <Icon name="error" size={20} filled className="text-status-error shrink-0" />
            <p className="text-label-md text-status-error">{`Fix ${errorCount} ${errorCount === 1 ? "field" : "fields"} to continue.`}</p>
          </div>
        )}
        {bare ? (
          <>
            {above}
            {/* Heading + autosave status (larger screens) */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-headline-md text-text-heading">{title}</h1>
                <p className="text-body-md text-text-caption mt-1">{subtitle}</p>
              </div>
              <AutosaveChip saving={saving} savedAt={savedAt} failed={notSaved} />
            </div>
            {children}
          </>
        ) : (
          <section className="relative bg-surface-card rounded-xl shadow-sm p-5 sm:p-8 overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" aria-hidden="true" />
            {/* Heading + autosave status (larger screens) */}
            {!hideCardHeader && (
              <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-headline-md text-text-heading">{title}</h1>
                  <p className="text-body-md text-text-caption mt-1">{subtitle}</p>
                </div>
                <AutosaveChip saving={saving} savedAt={savedAt} failed={notSaved} />
              </div>
            )}
            {children}
          </section>
        )}
      </main>

      {/* Sticky action bar (Back, Save & exit, Next). Phones hide "Save & exit" because ✕ in the top bar does the same. */}
      <footer className="fixed bottom-0 inset-x-0 z-40 bg-surface-card/95 backdrop-blur border-t border-border-subtle" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className={`${wide ? "max-w-5xl" : "max-w-3xl"} mx-auto px-4 sm:px-6 h-[72px] flex items-center gap-2 sm:gap-3`}>
          {backHref ? (
            <Link href={backHref} className="h-11 px-3 sm:px-4 rounded-lg text-label-md text-on-surface bg-surface-container-low hover:bg-surface-container-high flex items-center gap-1 shrink-0">
              <Icon name="arrow_back" size={18} />
              <span>Back</span>
            </Link>
          ) : (
            <button type="button" disabled className="h-11 px-3 sm:px-4 rounded-lg text-label-md text-text-caption bg-surface-container-low flex items-center gap-1 opacity-60 cursor-not-allowed shrink-0">
              <Icon name="arrow_back" size={18} />
              <span>Back</span>
            </button>
          )}
          <button type="button" disabled={leaving} onClick={() => void saveAndExit()} className="hidden sm:flex h-11 px-4 rounded-lg text-label-md text-secondary hover:bg-surface-container-low items-center ml-auto disabled:opacity-60">
            Save &amp; exit
          </button>
          <button
            type={onNext ? "button" : "submit"}
            form={onNext ? undefined : form}
            onClick={onNext}
            disabled={nextBusy}
            className={`flex-1 sm:flex-none h-11 px-5 sm:px-6 rounded-lg text-label-md text-on-primary bg-primary-container hover:bg-primary-hover shadow-sm flex items-center justify-center ${nextContent ? "gap-1.5 disabled:opacity-70" : "gap-1 disabled:opacity-60"} transition active:scale-[0.99]`}
          >
            {nextContent ?? (
              <>
                <span>{nextLabel}</span>
                <Icon name={nextIcon} size={18} />
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
