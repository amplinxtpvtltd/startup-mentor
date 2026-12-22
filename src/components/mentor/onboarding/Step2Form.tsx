"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { BIO_MAX, BIO_MIN, saveOnboardingDraft, type MentorStep2Draft, type OnboardingAccount } from "@/lib/mentor/onboarding";
import { EXPERIENCE } from "@/lib/mentor/profile";
import { mentorRoutes } from "@/lib/portal/routes";
import { readStored } from "@/lib/storage";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: prefilled values and the browser-kept draft.
import { DEMO_STEP2, onboardingKey } from "@/demo/mentor/onboardingDemo";
import { MentorWizardFrame } from "./MentorWizardFrame";

const saveStep2 = (data: MentorStep2Draft) => saveOnboardingDraft("step2", data);
const TITLE = "Professional details";
const SUBTITLE = "Your current role and experience help us match you with the right startups.";

type Errors = { designation?: boolean; organisation?: boolean; experience?: boolean; bio?: boolean };

/** Step 2 of the Mentor onboarding: Professional details (Mentor PRD M-10). */
export function Step2Form({ account, serverDraft, demoErrors }: { account: OnboardingAccount; serverDraft: MentorStep2Draft | null; demoErrors: boolean }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <MentorWizardFrame step={2} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={false} savedAt={null} backHref={mentorRoutes.onboardingStep(1)}>
        <div className="h-96" aria-hidden="true" />
      </MentorWizardFrame>
    );
  }
  return <Step2Editor account={account} serverDraft={serverDraft} demoErrors={demoErrors} />;
}

function Step2Editor({ account, serverDraft, demoErrors }: { account: OnboardingAccount; serverDraft: MentorStep2Draft | null; demoErrors: boolean }) {
  const router = useRouter();
  // The organisation the mentor signed up with (a company e-mail), filled in for them.
  const signupOrg = account.organisation;
  const [form, setForm] = useState<MentorStep2Draft>(() => {
    const start = readStored<MentorStep2Draft | null>(onboardingKey("step2"), null) ?? serverDraft ?? { ...DEMO_STEP2, organisation: signupOrg };
    // PROTOTYPE ONLY – remove before release: ?demo=errors shows screen 10a.
    return demoErrors ? { ...start, designation: "", bio: "Precast expert." } : start;
  });
  const [errors, setErrors] = useState<Errors>(() => (demoErrors ? { designation: true, bio: true } : {}));
  const { saving, savedAt } = useAutosave(saveStep2, form);
  const errorCount = Object.values(errors).filter(Boolean).length;

  /** Editing a field: its error clears once it is valid (the bio: once it reaches 100 characters). */
  function change<K extends keyof MentorStep2Draft>(key: K, value: MentorStep2Draft[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) {
      const text = String(value).trim();
      const stillBad = key === "bio" ? text.length < BIO_MIN : text === "";
      if (!stillBad) setErrors((current) => ({ ...current, [key]: false }));
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const bioLength = form.bio.trim().length;
    const found: Errors = {
      designation: form.designation.trim().length < 2,
      organisation: form.organisation.trim().length < 2,
      experience: !form.experience,
      bio: bioLength < BIO_MIN || bioLength > BIO_MAX,
    };
    setErrors(found);
    if (!Object.values(found).some(Boolean)) {
      router.push(mentorRoutes.onboardingStep(3));
      return;
    }
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('#step-form [aria-invalid="true"]');
      first?.focus();
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <MentorWizardFrame step={2} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={saving} savedAt={savedAt} errorCount={errorCount} backHref={mentorRoutes.onboardingStep(1)}>
      <form id="step-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="designation" className="block text-label-md text-on-surface mb-1.5">
              Current designation <span className="text-status-error" aria-hidden="true">*</span>
            </label>
            <input id="designation" name="designation" type="text" className="field" required minLength={2} maxLength={100} autoComplete="organization-title" placeholder="e.g. Director" aria-describedby="designation-error" aria-invalid={errors.designation ? true : undefined} value={form.designation} onChange={(e) => change("designation", e.target.value)} />
            {errors.designation && (
              <p id="designation-error" className="text-body-sm text-status-error mt-1.5">
                Enter your designation.
              </p>
            )}
          </div>
          <div>
            <label htmlFor="organisation" className="block text-label-md text-on-surface mb-1.5">
              Organisation <span className="text-status-error" aria-hidden="true">*</span>
            </label>
            <input id="organisation" name="organisation" type="text" className="field" required minLength={2} maxLength={120} autoComplete="organization" placeholder="Company name" aria-describedby="organisation-hint organisation-error" aria-invalid={errors.organisation ? true : undefined} value={form.organisation} onChange={(e) => change("organisation", e.target.value)} />
            {/* "Filled from your company email" shows only while the field still holds the signup organisation. */}
            {signupOrg && form.organisation.trim() === signupOrg && (
              <p id="organisation-hint" className="text-body-sm text-text-caption mt-1.5 flex items-center gap-1">
                <Icon name="mark_email_read" size={14} />
                Filled from your company email
              </p>
            )}
            {errors.organisation && (
              <p id="organisation-error" className="text-body-sm text-status-error mt-1.5">
                Enter your organisation.
              </p>
            )}
          </div>
        </div>

        <div className="md:w-1/2 md:pr-2.5">
          <label htmlFor="experience" className="block text-label-md text-on-surface mb-1.5">
            Years of experience <span className="text-status-error" aria-hidden="true">*</span>
          </label>
          <select id="experience" name="experience" className="field cursor-pointer" required aria-describedby="experience-error" aria-invalid={errors.experience ? true : undefined} value={form.experience} onChange={(e) => change("experience", e.target.value)}>
            <option value="">Select years</option>
            {Object.entries(EXPERIENCE).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
          {errors.experience && (
            <p id="experience-error" className="text-body-sm text-status-error mt-1.5">
              Select your years of experience.
            </p>
          )}
        </div>

        {/* Short bio: 100 to 600 characters, with a live counter */}
        <div>
          <label htmlFor="bio" className="block text-label-md text-on-surface mb-1.5">
            Short bio <span className="text-status-error" aria-hidden="true">*</span>
          </label>
          <textarea id="bio" name="bio" rows={5} className="field leading-[22px]" required minLength={BIO_MIN} maxLength={BIO_MAX} placeholder="Your industry background and how you help early teams." aria-describedby="bio-hint bio-error bio-counter" aria-invalid={errors.bio ? true : undefined} value={form.bio} onChange={(e) => change("bio", e.target.value)} />
          <div className="flex items-start justify-between gap-3 mt-1.5">
            <div>
              {errors.bio ? (
                <p id="bio-error" className="text-body-sm text-status-error">
                  Write at least 100 characters.
                </p>
              ) : (
                <p id="bio-hint" className="text-body-sm text-text-caption">
                  Startups see this on your profile. 100–600 characters.
                </p>
              )}
            </div>
            <span id="bio-counter" className={`text-body-sm shrink-0 tabular-nums ${errors.bio ? "text-status-error font-semibold" : "text-text-caption"}`} aria-live="polite">{`${form.bio.length} / ${BIO_MAX}`}</span>
          </div>
        </div>
      </form>
    </MentorWizardFrame>
  );
}
