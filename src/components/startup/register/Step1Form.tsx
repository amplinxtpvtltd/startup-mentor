"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Select } from "@/components/ui/Select";
import { TextField } from "@/components/ui/TextField";
import { startupRoutes } from "@/lib/portal/routes";
import { STATES } from "@/lib/startup/options";
import { EMPTY_STEP1, foundedYearOptions, saveRegistrationDraft, type Step1Draft } from "@/lib/startup/registration";
import { useAutosave } from "@/lib/useAutosave";
import { LogoUpload, type LogoPreview } from "./LogoUpload";
import { WizardFrame } from "./WizardFrame";

const saveStep1 = (data: Step1Draft) => saveRegistrationDraft(1, data);

type Errors = Partial<Record<keyof Step1Draft, string>>;

/** A web address must be https and have a dot in the host name ("https://example.com"). */
function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.indexOf(".") > 0;
  } catch {
    return false;
  }
}
/** A LinkedIn page address must be https and on linkedin.com. */
function isLinkedInUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /(^|\.)linkedin\.com$/i.test(url.hostname);
  } catch {
    return false;
  }
}

const TITLE = "Basic details";
const SUBTITLE = "Tell us about your startup.";

/**
 * Step 1 of the registration wizard: Basic details (Startup PRD S-07).
 * Starts from the draft the server saved, or from blank fields.
 */
export function Step1Form({ currentYear, serverDraft }: { currentYear: number; serverDraft: Step1Draft | null }) {
  return <Step1Editor currentYear={currentYear} serverDraft={serverDraft} />;
}

function Step1Editor({ currentYear, serverDraft }: { currentYear: number; serverDraft: Step1Draft | null }) {
  const router = useRouter();
  // Start from the draft the server saved, or from blank fields.
  const [form, setForm] = useState<Step1Draft>(() => serverDraft ?? EMPTY_STEP1);
  const [errors, setErrors] = useState<Errors>({});
  // The logo is optional and starts empty.
  const [logo, setLogo] = useState<LogoPreview | null>(null);
  const { saving, failed } = useAutosave(saveStep1, form);

  const set = (key: keyof Step1Draft, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined })); // typing clears that field's error
  };

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Errors = {};
    if (form.startupName.trim().length < 2) found.startupName = "Enter your startup name.";
    if (!form.foundedYear) found.foundedYear = "Select the year you were founded.";
    if (form.hqCity.trim() === "") found.hqCity = "Enter your HQ city.";
    if (!form.hqState) found.hqState = "Select your state.";
    if (!isHttpsUrl(form.website.trim())) found.website = "Enter a valid URL starting with https://";
    if (form.linkedin.trim() !== "" && !isLinkedInUrl(form.linkedin.trim())) found.linkedin = "Enter a linkedin.com URL.";
    // The logo is optional: nothing to check here (a wrong type or size is caught when a file is picked).
    setErrors(found);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => {
        const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.focus();
        first?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }
    router.push(startupRoutes.registerStep(2));
  }

  return (
    <WizardFrame step={1} title={TITLE} subtitle={SUBTITLE} saving={saving} failed={failed}>
      <form id="step-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-5">
          <TextField
            label={<>Startup name <span className="text-status-error" aria-hidden="true">*</span></>}
            name="startupName"
            maxLength={100}
            autoComplete="organization"
            placeholder="Your startup name"
            value={form.startupName}
            onChange={(e) => set("startupName", e.target.value)}
            error={errors.startupName}
          />
          <Select
            label={<>Founded year <span className="text-status-error" aria-hidden="true">*</span></>}
            placeholder="Select year"
            options={foundedYearOptions(currentYear)}
            value={form.foundedYear}
            onChange={(e) => set("foundedYear", e.target.value)}
            error={errors.foundedYear}
          />
          <TextField
            label={<>HQ city <span className="text-status-error" aria-hidden="true">*</span></>}
            name="hqCity"
            maxLength={80}
            autoComplete="address-level2"
            placeholder="e.g. Pune"
            value={form.hqCity}
            onChange={(e) => set("hqCity", e.target.value)}
            error={errors.hqCity}
          />
          <Select
            label={<>State / UT <span className="text-status-error" aria-hidden="true">*</span></>}
            placeholder="Select state"
            options={STATES.map((state) => ({ value: state, label: state }))}
            value={form.hqState}
            onChange={(e) => set("hqState", e.target.value)}
            error={errors.hqState}
          />
          <TextField
            label={<>Website <span className="text-status-error" aria-hidden="true">*</span></>}
            name="website"
            type="url"
            maxLength={200}
            autoComplete="url"
            placeholder="https://yourstartup.com"
            value={form.website}
            onChange={(e) => set("website", e.target.value)}
            error={errors.website}
          />
          <TextField
            label="LinkedIn page"
            labelNote="Optional"
            name="linkedin"
            type="url"
            maxLength={200}
            placeholder="https://linkedin.com/company/your-startup"
            value={form.linkedin}
            onChange={(e) => set("linkedin", e.target.value)}
            error={errors.linkedin}
          />
        </div>
        <LogoUpload logo={logo} onChange={setLogo} />
      </form>
    </WizardFrame>
  );
}
