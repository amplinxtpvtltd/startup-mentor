"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import { CATEGORIES, DOMAINS, FUNDING, STAGE_DETAILS } from "@/lib/startup/options";
import { saveRegistrationDraft, type Step3Draft } from "@/lib/startup/registration";
import { readStored } from "@/lib/storage";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: prefilled values and the browser-kept draft.
import { DEMO_STEP3, draftKey } from "@/demo/startup/registrationDemo";
import styles from "./step3.module.css";
import { WizardFrame } from "./WizardFrame";

const saveStep3 = (data: Step3Draft) => saveRegistrationDraft(3, data);
const TITLE = "Category & stage";
const SUBTITLE = "What you build and how far along you are.";

/** Step 3 of the registration wizard: Category & stage (Startup PRD S-07). */
export function Step3Form({ serverDraft }: { serverDraft: Step3Draft | null }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <WizardFrame step={3} title={TITLE} subtitle={SUBTITLE} saving={false} width="4xl" spaced>
        <div className="h-96" aria-hidden="true" />
      </WizardFrame>
    );
  }
  return <Step3Editor serverDraft={serverDraft} />;
}

type Errors = { category?: boolean; domains?: boolean; stage?: boolean; funding?: boolean };

function Step3Editor({ serverDraft }: { serverDraft: Step3Draft | null }) {
  const router = useRouter();
  const [form, setForm] = useState<Step3Draft>(() => {
    const saved = readStored<Step3Draft | null>(draftKey(3), null) ?? serverDraft ?? DEMO_STEP3;
    // Drafts saved before the funding field existed have none: use the demo value so it is never blank.
    return { ...saved, funding: saved.funding || DEMO_STEP3.funding };
  });
  const [errors, setErrors] = useState<Errors>({});
  const [stageOpen, setStageOpen] = useState(false); // phones: the folded stage cards
  const { saving, failed } = useAutosave(saveStep3, form);
  const toggleButton = useRef<HTMLButtonElement>(null);
  const cards = useRef<HTMLDivElement>(null);

  const stage = STAGE_DETAILS.find((s) => s.id === form.stage);
  const isPhone = () => window.matchMedia("(max-width: 639px)").matches;
  const clear = (key: keyof Errors) => setErrors((current) => ({ ...current, [key]: false }));

  function toggleDomain(id: string, checked: boolean) {
    setForm((current) => ({ ...current, domains: checked ? [...current.domains, id] : current.domains.filter((d) => d !== id) }));
    clear("domains");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Errors = {
      category: !form.category,
      domains: form.domains.length === 0,
      stage: !form.stage,
      funding: !form.funding,
    };
    setErrors(found);
    if (!Object.values(found).some(Boolean)) {
      router.push(startupRoutes.registerStep(4));
      return;
    }
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (!first) return;
      let target: HTMLElement | null = first.tagName === "FIELDSET" ? first.querySelector("input") : first;
      // On phones the stage radios are folded away (they cannot take focus), so focus the picker button instead.
      if (first.id === "stage" && isPhone()) target = toggleButton.current;
      target?.focus();
      first.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <WizardFrame step={3} title={TITLE} subtitle={SUBTITLE} saving={saving} failed={failed} width="4xl" spaced>
      <form id="step-form" onSubmit={handleSubmit} noValidate className="space-y-8">
        {/* Primary category (admin-managed list in production) */}
        <div className="max-w-md">
          <label htmlFor="category" className="block text-label-md text-on-surface mb-1.5">
            Primary category <span className="text-status-error" aria-hidden="true">*</span>
          </label>
          <select
            id="category"
            name="category"
            className="field cursor-pointer"
            required
            aria-invalid={errors.category ? true : undefined}
            value={form.category}
            onChange={(e) => {
              setForm({ ...form, category: e.target.value });
              clear("category");
            }}
          >
            <option value="">Select category</option>
            {Object.entries(CATEGORIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {errors.category && <p className="text-body-sm text-status-error mt-1.5">Select a category.</p>}
        </div>

        {/* Innovation domains (multi-select chips) */}
        <fieldset id="domains" aria-describedby="domains-hint" aria-invalid={errors.domains ? true : undefined} className={errors.domains ? styles.groupInvalid : ""}>
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <legend className="text-label-md text-on-surface">
              Innovation domains <span className="text-status-error" aria-hidden="true">*</span>
            </legend>
            <span className="text-body-sm text-primary-container font-semibold" aria-live="polite">
              {form.domains.length ? `${form.domains.length} selected` : ""}
            </span>
          </div>
          <p id="domains-hint" className="text-body-sm text-text-caption mb-3">
            Select all that apply.
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(DOMAINS).map(([id, label]) => (
              <label key={id} className={`${styles.chip} cursor-pointer select-none h-10 px-3.5 rounded-full text-label-md inline-flex items-center gap-1.5 transition-colors`}>
                <input type="checkbox" name="domains" value={id} checked={form.domains.includes(id)} onChange={(e) => toggleDomain(id, e.target.checked)} className="sr-only" />
                <Icon name="add" size={18} className={styles.chipAdd} />
                <Icon name="check" size={18} className={styles.chipCheck} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          {errors.domains && <p className="text-body-sm text-status-error mt-2">Select at least one domain.</p>}
        </fieldset>

        {/* Current stage (single choice) */}
        <fieldset id="stage" aria-invalid={errors.stage ? true : undefined} className={errors.stage ? styles.groupInvalid : ""}>
          <legend className="text-label-md text-on-surface mb-1.5 sm:mb-3">
            Current stage <span className="text-status-error" aria-hidden="true">*</span>
          </legend>
          {/* Phones only: a select-style button that shows the chosen stage and unfolds the cards below. */}
          <button
            ref={toggleButton}
            type="button"
            aria-expanded={stageOpen}
            aria-controls="stage-cards"
            data-invalid={errors.stage ? "true" : undefined}
            onClick={() => {
              const open = !stageOpen;
              setStageOpen(open);
              // Move focus to the chosen card (or the first) so keyboard users land inside the list.
              if (open) requestAnimationFrame(() => (cards.current?.querySelector<HTMLInputElement>("input:checked") ?? cards.current?.querySelector<HTMLInputElement>("input"))?.focus());
            }}
            className={`${styles.toggle} sm:hidden w-full h-14 px-3 rounded-xl border border-border-subtle bg-surface-card shadow-sm flex items-center gap-3 text-left`}
          >
            <span className="w-9 h-9 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center shrink-0">
              <Icon name={stage?.icon ?? "flag"} size={20} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-label-md text-text-heading truncate">{stage?.label ?? "Select stage"}</span>
              <span className="block text-body-sm text-text-caption truncate">{stage?.desc ?? ""}</span>
            </span>
            <Icon name="expand_more" className={`${styles.chevron} text-text-caption transition-transform`} size={24} />
          </button>
          <div
            ref={cards}
            id="stage-cards"
            className={`${styles.stageCards} ${stageOpen ? styles.open : ""} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-3 mt-2 sm:mt-0`}
            onKeyDown={(event) => {
              // Esc inside the open list closes it and returns focus to the button.
              if (event.key === "Escape" && isPhone() && stageOpen) {
                setStageOpen(false);
                toggleButton.current?.focus();
              }
            }}
            onClick={(event) => {
              // Close on a pointer pick only: arrow keys also change the choice, and closing then would trap keyboard users.
              if (isPhone() && (event.target as HTMLElement).closest("label")) setTimeout(() => {
                setStageOpen(false);
                toggleButton.current?.focus();
              }, 120);
            }}
          >
            {STAGE_DETAILS.map((item) => (
              <label key={item.id} className={`${styles.stage} cursor-pointer rounded-xl p-3.5 lg:p-4 flex lg:flex-col items-center lg:items-start gap-3 transition-colors`}>
                <input
                  type="radio"
                  name="stage"
                  value={item.id}
                  checked={form.stage === item.id}
                  onChange={() => {
                    setForm({ ...form, stage: item.id });
                    clear("stage");
                  }}
                  className="sr-only"
                />
                <span className={`${styles.stageIcon} w-11 h-11 rounded-lg flex items-center justify-center shrink-0`}>
                  <Icon name={item.icon} size={22} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-title text-text-heading">{item.label}</span>
                  <span className="block text-body-sm text-text-caption mt-0.5">{item.desc}</span>
                </span>
                <span aria-hidden="true" className={`${styles.stageDot} w-5 h-5 rounded-full shrink-0 lg:hidden`} />
              </label>
            ))}
          </div>
          {errors.stage && <p className="text-body-sm text-status-error mt-2">Select your current stage.</p>}
        </fieldset>

        {/* Funding stage (single choice, required) */}
        <div className="max-w-md">
          <label htmlFor="funding" className="block text-label-md text-on-surface mb-1.5">
            Funding stage <span className="text-status-error" aria-hidden="true">*</span>
          </label>
          <select
            id="funding"
            name="funding"
            className="field cursor-pointer"
            required
            aria-invalid={errors.funding ? true : undefined}
            value={form.funding}
            onChange={(e) => {
              setForm({ ...form, funding: e.target.value });
              clear("funding");
            }}
          >
            <option value="">Select funding stage</option>
            {Object.entries(FUNDING).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {errors.funding && <p className="text-body-sm text-status-error mt-1.5">Select your funding stage.</p>}
        </div>
      </form>
    </WizardFrame>
  );
}
