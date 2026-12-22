"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import { BUSINESS_TEXT_FIELDS, MAX_COMPETITORS, saveRegistrationDraft, type Step4Draft } from "@/lib/startup/registration";
import { readStored } from "@/lib/storage";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: prefilled values and the browser-kept draft.
import { DEMO_STEP4, draftKey } from "@/demo/startup/registrationDemo";
import { WizardFrame } from "./WizardFrame";

const saveStep4 = (data: Step4Draft) => saveRegistrationDraft(4, data);
const TITLE = "Business profile";
const SUBTITLE = "This becomes your one-page profile shown to mentors and investors. Short, clear answers work best.";

/** "150000000" becomes "15,00,00,000" (Indian digit grouping). */
function groupIndian(digits: string): string {
  return digits ? Number(digits).toLocaleString("en-IN") : "";
}
/** "≈ ₹15 crore" / "≈ ₹5 lakh" so the founder can check the zeros. */
function valuationWords(digits: string): string {
  const n = Number(digits);
  if (!n) return "";
  if (n >= 1e7) return `≈ ₹${(n / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 2 })} crore`;
  if (n >= 1e5) return `≈ ₹${(n / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 2 })} lakh`;
  return "";
}

/** Step 4 of the registration wizard: Business profile (Startup PRD S-07). */
export function Step4Form({ serverDraft }: { serverDraft: Step4Draft | null }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <WizardFrame step={4} title={TITLE} subtitle={SUBTITLE} saving={false} spaced6>
        <div className="h-96" aria-hidden="true" />
      </WizardFrame>
    );
  }
  return <Step4Editor serverDraft={serverDraft} />;
}

function Step4Editor({ serverDraft }: { serverDraft: Step4Draft | null }) {
  const router = useRouter();
  const [form, setForm] = useState<Step4Draft>(() => readStored<Step4Draft | null>(draftKey(4), null) ?? serverDraft ?? DEMO_STEP4);
  const [tagText, setTagText] = useState("");
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const { saving, failed } = useAutosave(saveStep4, form);
  const full = form.competitors.length >= MAX_COMPETITORS;

  /** Adds a competitor name (commas removed, cut to 40 characters, no duplicates, at most 10). */
  function addTag(raw: string) {
    const value = raw.replace(/,/g, "").trim().slice(0, 40);
    if (!value || form.competitors.length >= MAX_COMPETITORS) return;
    if (form.competitors.some((c) => c.toLowerCase() === value.toLowerCase())) return;
    setForm((current) => ({ ...current, competitors: [...current.competitors, value] }));
  }

  function handleTagKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag(tagText);
      setTagText("");
    } else if (event.key === "Backspace" && !tagText && form.competitors.length) {
      setForm((current) => ({ ...current, competitors: current.competitors.slice(0, -1) }));
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Record<string, boolean> = {};
    for (const field of BUSINESS_TEXT_FIELDS) found[field.id] = form[field.id].trim() === "";
    setErrors(found);
    if (!Object.values(found).some(Boolean)) {
      router.push(startupRoutes.registerStep(5));
      return;
    }
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus();
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <WizardFrame step={4} title={TITLE} subtitle={SUBTITLE} saving={saving} failed={failed} spaced6>
      <form id="step-form" onSubmit={handleSubmit} noValidate className="space-y-6">
        <div className="space-y-6">
          {BUSINESS_TEXT_FIELDS.map((field) => {
            const length = form[field.id].length;
            return (
              <div key={field.id}>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor={field.id} className="text-label-md text-on-surface">
                    {field.label} <span className="text-status-error" aria-hidden="true">*</span>
                  </label>
                  <span id={`${field.id}-count`} className={`text-body-sm tabular-nums ${length >= field.max * 0.9 ? "text-status-warning" : "text-text-caption"}`}>
                    {length}/{field.max}
                  </span>
                </div>
                <p id={`${field.id}-hint`} className="text-body-sm text-text-caption mb-2">
                  {field.hint}
                </p>
                <textarea
                  id={field.id}
                  name={field.id}
                  rows={field.rows}
                  maxLength={field.max}
                  required
                  className="field"
                  aria-describedby={`${field.id}-hint ${field.id}-count`}
                  aria-invalid={errors[field.id] ? true : undefined}
                  value={form[field.id]}
                  onChange={(e) => {
                    setForm({ ...form, [field.id]: e.target.value });
                    setErrors((current) => ({ ...current, [field.id]: false }));
                  }}
                />
                {errors[field.id] && <p className="text-body-sm text-status-error mt-1.5">This field is required.</p>}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Valuation (optional) */}
          <div>
            <label htmlFor="valuation" className="flex items-center justify-between text-label-md text-on-surface mb-1.5">
              <span>Valuation (₹)</span>
              <span className="text-body-sm text-text-caption">Optional</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-title text-text-caption pointer-events-none" aria-hidden="true">
                ₹
              </span>
              <input
                id="valuation"
                name="valuation"
                type="text"
                inputMode="numeric"
                className="field pl-8!"
                maxLength={20}
                placeholder="e.g. 15,00,00,000"
                aria-describedby="valuation-words"
                value={groupIndian(form.valuation)}
                onChange={(e) => setForm({ ...form, valuation: e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 15) })}
              />
            </div>
            <p id="valuation-words" className="text-body-sm text-text-caption mt-1.5">
              {valuationWords(form.valuation)}
            </p>
          </div>

          {/* Competitors (optional tag input) */}
          <div>
            <label htmlFor="competitor-input" className="flex items-center justify-between text-label-md text-on-surface mb-1.5">
              <span>Competitors</span>
              <span className="text-body-sm text-text-caption">Optional</span>
            </label>
            <div className="border border-border-subtle bg-surface-card shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition focus-within:border-primary-container focus-within:shadow-[0_0_0_1px_var(--color-primary-container)] rounded-xl sm:rounded-lg p-1.5 flex flex-wrap items-center gap-1.5 min-h-[3rem] sm:min-h-[42px]">
              <ul className="contents" aria-label="Competitors added">
                {form.competitors.map((tag) => (
                  <li key={tag} className="inline-flex items-center gap-1 h-8 pl-3 pr-1 rounded-full bg-surface-container-low text-primary-container text-body-sm font-semibold">
                    <span>{tag}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${tag}`}
                      onClick={() => setForm((current) => ({ ...current, competitors: current.competitors.filter((c) => c !== tag) }))}
                      className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-error-container/60 hover:text-status-error"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
              <input
                id="competitor-input"
                type="text"
                maxLength={40}
                disabled={full}
                className="flex-1 min-w-[8rem] h-8 px-2 bg-transparent outline-hidden text-body-md placeholder:text-text-caption/70"
                placeholder={full ? "Limit reached" : "Type a name, press Enter"}
                aria-describedby="competitor-hint"
                value={tagText}
                onChange={(e) => setTagText(e.target.value)}
                onKeyDown={handleTagKey}
                onBlur={() => {
                  if (tagText.trim()) {
                    addTag(tagText);
                    setTagText("");
                  }
                }}
              />
            </div>
            <p id="competitor-hint" className="text-body-sm text-text-caption mt-1.5">
              Up to 10. Press Enter or comma to add.
            </p>
          </div>
        </div>
      </form>
    </WizardFrame>
  );
}
