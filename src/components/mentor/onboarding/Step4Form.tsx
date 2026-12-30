"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { EMPTY_STEP4, newestDraft, saveOnboardingDraft, type MentorStep4Draft } from "@/lib/mentor/onboarding";
import { DAYS, modelOf, MODELS, NOTE_MAX } from "@/lib/mentor/profile";
import { mentorRoutes } from "@/lib/portal/routes";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
import { MentorWizardFrame } from "./MentorWizardFrame";

const saveStep4 = (data: MentorStep4Draft) => saveOnboardingDraft("step4", data);
const TITLE = "Engagement model";
const SUBTITLE = "Choose how you want to mentor and which days you are available.";

/** The line under each model's name. */
const MODEL_HINTS: Record<(typeof MODELS)[number]["id"], string> = {
  "pro-bono": "Mentor for free",
  paid: "Charge a fee",
  equity: "Take a small equity share",
};

type Errors = { note?: boolean; days?: boolean };

/** Step 4 of the Mentor onboarding: Engagement model and available days (Mentor PRD M-12). */
export function Step4Form({ serverDraft }: { serverDraft: MentorStep4Draft | null }) {
  // The newest draft may only exist in the browser, so the form is drawn after mounting.
  const mounted = useMounted();
  if (!mounted) {
    return (
      <MentorWizardFrame step={4} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={false} savedAt={null} bare wide backHref={mentorRoutes.onboardingStep(3)}>
        <div className="h-96" aria-hidden="true" />
      </MentorWizardFrame>
    );
  }
  return <Step4Editor serverDraft={serverDraft} />;
}

function Step4Editor({ serverDraft }: { serverDraft: MentorStep4Draft | null }) {
  const router = useRouter();
  const [form, setForm] = useState<MentorStep4Draft>(() => newestDraft("step4", serverDraft) ?? EMPTY_STEP4);
  // Errors appear after the first Next and clear as soon as the field is fixed.
  const [tried, setTried] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { saving, savedAt, failed, saveNow } = useAutosave(saveStep4, form);

  const model = modelOf(form.model);
  // Days are listed Monday first, whatever order they were ticked in.
  const chosen = DAYS.filter((d) => form.days.includes(d.id));
  const dayNames = chosen.map((d) => d.label).join(", ");
  const found: Errors = { note: model.note && !form.note.trim(), days: chosen.length === 0 };
  const errors: Errors = tried ? found : {};
  const errorCount = Object.values(errors).filter(Boolean).length;

  const toggleDay = (id: string, on: boolean) => setForm({ ...form, days: on ? [...form.days, id] : form.days.filter((d) => d !== id) });

  /** Save first, then open step 5. When saving fails the mentor stays here and sees the warning. */
  async function goNext() {
    setLeaving(true);
    if (await saveNow(form)) router.push(mentorRoutes.onboardingStep(5));
    else setLeaving(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (!found.note && !found.days) {
      void goNext();
      return;
    }
    requestAnimationFrame(() => {
      const first = document.getElementById(found.note ? "f-note" : "g-days");
      first?.focus();
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  const summary = [
    { icon: model.icon, label: "Model", value: model.label },
    { icon: "date_range", label: "Available days", value: dayNames || "—" },
  ];

  return (
    <MentorWizardFrame step={4} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={saving} savedAt={savedAt} failed={failed} saveNow={saveNow} nextBusy={leaving} errorCount={errorCount} bare wide backHref={mentorRoutes.onboardingStep(3)}>
      {/* Desktop: form (8 columns) + live summary (4 columns). Phones: form, then the note. */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form id="step-form" onSubmit={handleSubmit} noValidate className="lg:col-span-8 relative bg-surface-card rounded-xl shadow-sm p-5 sm:p-6 space-y-6 overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" aria-hidden="true" />

          {/* 1. Engagement model: one of three cards (a hidden radio inside each) */}
          <fieldset>
            <legend className="text-label-md text-on-surface mb-3">
              How do you want to mentor? <span className="text-status-error" aria-hidden="true">*</span>
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {MODELS.map((m) => {
                const selected = model.id === m.id;
                return (
                  <label key={m.id} className={`cursor-pointer select-none rounded-xl p-4 flex sm:flex-col items-center sm:items-start gap-3 border transition-colors has-focus-visible:ring-3 has-focus-visible:ring-primary-container/35 ${selected ? "border-primary-container ring-1 ring-primary-container bg-surface-container-low" : "border-border-subtle bg-surface-card hover:bg-surface-container-low"}`}>
                    <input type="radio" name="model" value={m.id} checked={selected} onChange={() => setForm({ ...form, model: m.id })} className="sr-only" />
                    <span aria-hidden="true" className={`w-5 h-5 rounded-full shrink-0 sm:order-first sm:self-end sm:-mb-8 ${selected ? "border-[6px] border-primary-container" : "border-2 border-outline-variant"}`} />
                    <span className="w-10 h-10 rounded-lg bg-surface-container-high text-primary-container flex items-center justify-center shrink-0">
                      <Icon name={m.icon} size={22} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-title text-text-heading">{m.label}</span>
                      <span className="block text-body-sm text-text-caption">{MODEL_HINTS[m.id]}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            {/* Fee or equity note: only for Paid and Equity */}
            {model.note && (
              <div className="mt-4">
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <label htmlFor="f-note" className="text-label-md text-on-surface">
                    Fee or equity note <span className="text-status-error" aria-hidden="true">*</span>
                  </label>
                  <span className="text-body-sm text-text-caption">{`${form.note.length} / ${NOTE_MAX}`}</span>
                </div>
                <textarea id="f-note" rows={3} maxLength={NOTE_MAX} required className="mfield" placeholder="e.g. ₹5,000 per session, billed monthly to the startup." aria-describedby="e-note" aria-invalid={errors.note ? true : undefined} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                {errors.note && (
                  <p id="e-note" className="mt-1.5 text-body-sm text-status-error">
                    {model.error}
                  </p>
                )}
              </div>
            )}
          </fieldset>

          <div className="h-px bg-border-subtle" aria-hidden="true" />

          {/* 2. Available days (at least 1) */}
          <fieldset id="g-days" tabIndex={-1} aria-invalid={errors.days ? true : undefined} aria-describedby="e-days" className={`outline-hidden -mx-2 px-2 py-2 ${errors.days ? "bg-error-container/35 rounded-xl" : ""}`}>
            <div className="flex items-baseline justify-between gap-3 mb-3">
              <legend className="text-label-md text-on-surface">
                Available days <span className="text-status-error" aria-hidden="true">*</span>
              </legend>
              <span className="text-body-sm text-primary-container font-semibold" aria-live="polite">{`${chosen.length} ${chosen.length === 1 ? "day" : "days"} selected`}</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {DAYS.map((d) => {
                const on = form.days.includes(d.id);
                return (
                  <label key={d.id} className={`cursor-pointer select-none h-11 rounded-lg border text-label-md flex items-center justify-center transition-colors has-focus-visible:ring-3 has-focus-visible:ring-primary-container/35 ${on ? "bg-primary-container border-primary-container text-on-primary" : "bg-surface-card border-border-subtle text-on-surface-variant hover:bg-surface-container-low"}`}>
                    <input type="checkbox" name="days" value={d.id} checked={on} onChange={(e) => toggleDay(d.id, e.target.checked)} className="sr-only" />
                    <span>{d.label}</span>
                  </label>
                );
              })}
            </div>
            {errors.days && (
              <p id="e-days" className="mt-2 text-body-sm text-status-error">
                Choose at least 1 day.
              </p>
            )}
          </fieldset>
        </form>

        {/* Right column: live summary (desktop only) + where to change this later */}
        <aside className="lg:col-span-4 lg:sticky lg:top-40 space-y-4">
          <section className="hidden lg:block bg-surface-card rounded-xl shadow-sm p-5" aria-labelledby="summary-title">
            <h2 id="summary-title" className="text-title text-text-heading mb-3">Your engagement</h2>
            <dl className="space-y-3">
              {summary.map((row) => (
                <div key={row.label} className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center shrink-0">
                    <Icon name={row.icon} size={18} />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-body-sm text-text-caption">{row.label}</dt>
                    <dd className="text-label-md text-text-heading break-words">{row.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>
          <p className="px-4 py-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
            <Icon name="info" size={18} className="text-secondary shrink-0" />
            <span>You can change these later in your Profile. After approval, a change of engagement model needs AmpliNxt approval.</span>
          </p>
        </aside>
      </div>
    </MentorWizardFrame>
  );
}
