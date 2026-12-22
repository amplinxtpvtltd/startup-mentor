"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { isLinkedIn } from "@/lib/mentor/profile";
import { saveOnboardingDraft, PHOTO_MAX_BYTES, PHOTO_TYPES, type MentorStep1Draft, type OnboardingAccount } from "@/lib/mentor/onboarding";
import { mentorRoutes } from "@/lib/portal/routes";
import { STATES } from "@/lib/startup/options";
import { readStored } from "@/lib/storage";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: prefilled values and the browser-kept draft.
import { DEMO_STEP1, onboardingKey } from "@/demo/mentor/onboardingDemo";
import { MentorWizardFrame } from "./MentorWizardFrame";

const saveStep1 = (data: MentorStep1Draft) => saveOnboardingDraft("step1", data);
const TITLE = "Personal details";
const SUBTITLE = "Startups see these details on your mentor profile.";

/** "Anil Mehta" becomes "AM". */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0] ?? "").charAt(0) + (parts.length > 1 ? (parts[parts.length - 1] ?? "").charAt(0) : "")).toUpperCase() || "?";
}

type Errors = { fullName?: boolean; city?: boolean; state?: boolean; linkedin?: boolean; photo?: boolean };

/** Step 1 of the Mentor onboarding: Personal details (Mentor PRD M-09). */
export function Step1Form({ account, serverDraft, demoErrors }: { account: OnboardingAccount; serverDraft: MentorStep1Draft | null; demoErrors: boolean }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <MentorWizardFrame step={1} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={false} savedAt={null}>
        <div className="h-96" aria-hidden="true" />
      </MentorWizardFrame>
    );
  }
  return <Step1Editor account={account} serverDraft={serverDraft} demoErrors={demoErrors} />;
}

function Step1Editor({ account, serverDraft, demoErrors }: { account: OnboardingAccount; serverDraft: MentorStep1Draft | null; demoErrors: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState<MentorStep1Draft>(() => {
    const start = readStored<MentorStep1Draft | null>(onboardingKey("step1"), null) ?? serverDraft ?? { ...DEMO_STEP1, fullName: account.fullName || DEMO_STEP1.fullName };
    // PROTOTYPE ONLY – remove before release: ?demo=errors shows screen 9a.
    return demoErrors ? { ...start, city: "", linkedin: "linkedin.com/in/example-anil" } : start;
  });
  const [errors, setErrors] = useState<Errors>(() => (demoErrors ? { city: true, linkedin: true, photo: true } : {}));
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const { saving, savedAt } = useAutosave(saveStep1, form);
  const photoInput = useRef<HTMLInputElement>(null);
  const photoUpload = useRef<HTMLButtonElement>(null);
  const urlRef = useRef<string | null>(null);

  // Free the temporary photo link when the screen closes.
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const errorCount = Object.values(errors).filter(Boolean).length;
  const clear = (key: keyof Errors) => setErrors((current) => ({ ...current, [key]: false }));

  function change<K extends keyof MentorStep1Draft>(key: K, value: MentorStep1Draft[K], errorKey: keyof Errors) {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[errorKey]) clear(errorKey);
  }

  /** Optional photo: PNG or JPG up to 2 MB. A wrong file is flagged and not kept. */
  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type) || file.size > PHOTO_MAX_BYTES) {
      if (photoInput.current) photoInput.current.value = "";
      setErrors((current) => ({ ...current, photo: true }));
      return;
    }
    clear("photo");
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(file); // local preview only; production uploads to private storage
    setPhotoUrl(urlRef.current);
  }

  function removePhoto() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    if (photoInput.current) photoInput.current.value = "";
    setPhotoUrl(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const linkedin = form.linkedin.trim();
    const found: Errors = {
      fullName: form.fullName.trim().length < 2,
      city: form.city.trim() === "",
      state: !form.state,
      linkedin: linkedin !== "" && !isLinkedIn(linkedin),
      photo: errors.photo === true, // keep a wrong photo flagged until it is fixed or removed
    };
    setErrors(found);
    if (!Object.values(found).some(Boolean)) {
      router.push(mentorRoutes.onboardingStep(2));
      return;
    }
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (!first) return;
      (first.id === "avatar" ? photoUpload.current : first)?.focus();
      first.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <MentorWizardFrame step={1} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={saving} savedAt={savedAt} errorCount={errorCount}>
      <form id="step-form" onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">
          {/* Left column (larger screens) / top (phones): photo */}
          <div className="md:col-span-4 flex md:flex-col items-center md:items-start gap-4">
            <span id="photo-label" className="hidden md:block text-label-md text-on-surface">
              Photo <span className="text-body-sm text-text-caption font-normal">(optional)</span>
            </span>
            <input ref={photoInput} id="photo-input" type="file" accept="image/png,image/jpeg" className="sr-only" aria-labelledby="photo-label" aria-describedby="photo-hint photo-error" onChange={(e) => pickPhoto(e.target.files?.[0])} />
            {/* Avatar: initials until a photo is picked; the camera button opens the file picker */}
            <div className="relative shrink-0">
              <div id="avatar" aria-invalid={errors.photo ? true : undefined} className={`w-16 h-16 md:w-28 md:h-28 rounded-full bg-linear-to-br from-surface-container-high to-[#acedfa] flex items-center justify-center overflow-hidden shadow-sm ${errors.photo ? "shadow-[0_0_0_2px_#DC2626]" : ""}`}>
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a local preview link; next/image cannot optimise it
                  <img src={photoUrl} alt="Your photo" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[22px] md:text-[36px] font-bold text-primary select-none">{initialsOf(form.fullName)}</span>
                )}
              </div>
              <button type="button" aria-label="Upload photo" onClick={() => photoInput.current?.click()} className="absolute -bottom-1 -right-1 md:bottom-1 md:right-1 w-7 h-7 md:w-8 md:h-8 rounded-full bg-primary-container text-on-primary flex items-center justify-center shadow-md hover:bg-primary-hover">
                <span className="md:hidden"><Icon name="photo_camera" size={16} /></span>
                <span className="hidden md:inline"><Icon name="photo_camera" size={18} /></span>
              </button>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <button ref={photoUpload} type="button" onClick={() => photoInput.current?.click()} className="inline-flex items-center gap-1 text-label-md text-primary-container hover:text-primary hover:underline">
                  <Icon name="upload" size={16} />
                  <span>{photoUrl ? "Change photo" : "Upload photo"}</span>
                </button>
                {photoUrl && (
                  <button type="button" onClick={removePhoto} className="text-label-md text-text-caption hover:text-status-error hover:underline">
                    Remove
                  </button>
                )}
              </div>
              <p id="photo-hint" className="text-body-sm text-text-caption mt-1">PNG or JPG, up to 2 MB</p>
              {errors.photo && (
                <p id="photo-error" className="text-body-sm text-status-error mt-1 flex items-center gap-1">
                  <Icon name="error" size={14} filled />
                  <span>File must be PNG or JPG up to 2 MB.</span>
                </p>
              )}
            </div>
          </div>

          {/* Right column: fields */}
          <div className="md:col-span-8 space-y-5">
            <div>
              <label htmlFor="full-name" className="block text-label-md text-on-surface mb-1.5">
                Full name <span className="text-status-error" aria-hidden="true">*</span>
              </label>
              <input id="full-name" name="fullName" type="text" className="field" required minLength={2} maxLength={100} autoComplete="name" aria-describedby="full-name-error" aria-invalid={errors.fullName ? true : undefined} value={form.fullName} onChange={(e) => change("fullName", e.target.value, "fullName")} />
              {errors.fullName && (
                <p id="full-name-error" className="text-body-sm text-status-error mt-1.5">
                  Enter your full name.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="city" className="block text-label-md text-on-surface mb-1.5">
                  City <span className="text-status-error" aria-hidden="true">*</span>
                </label>
                <input id="city" name="city" type="text" className="field" required maxLength={80} autoComplete="address-level2" placeholder="e.g. Pune" aria-describedby="city-error" aria-invalid={errors.city ? true : undefined} value={form.city} onChange={(e) => change("city", e.target.value, "city")} />
                {errors.city && (
                  <p id="city-error" className="text-body-sm text-status-error mt-1.5">
                    Enter your city.
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="state" className="block text-label-md text-on-surface mb-1.5">
                  State / UT <span className="text-status-error" aria-hidden="true">*</span>
                </label>
                <select id="state" name="state" className="field cursor-pointer" required aria-describedby="state-error" aria-invalid={errors.state ? true : undefined} value={form.state} onChange={(e) => change("state", e.target.value, "state")}>
                  <option value="">Select state</option>
                  {STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {errors.state && (
                  <p id="state-error" className="text-body-sm text-status-error mt-1.5">
                    Select your state.
                  </p>
                )}
              </div>
            </div>

            {/* Phone: verified at signup (M-05), read-only here */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="phone" className="text-label-md text-on-surface">
                  Phone
                </label>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-success/10 text-status-success text-label-sm">
                  <Icon name="check_circle" size={14} filled />
                  Verified
                </span>
              </div>
              <div className="relative">
                <input id="phone" name="phone" type="tel" className="field pr-11! text-on-surface-variant" readOnly aria-describedby="phone-hint" value={account.phone} />
                <Icon name="lock" size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-caption pointer-events-none" />
              </div>
              <p id="phone-hint" className="text-body-sm text-text-caption mt-1.5">
                Verified at signup. Contact AmpliNxt to change it.
              </p>
            </div>

            {/* LinkedIn profile: optional. If filled, it must be an https linkedin.com link. */}
            <div>
              <label htmlFor="linkedin" className="block text-label-md text-on-surface mb-1.5">
                LinkedIn profile
              </label>
              <input id="linkedin" name="linkedin" type="url" className="field" maxLength={200} placeholder="https://www.linkedin.com/in/your-name" aria-describedby="linkedin-error" aria-invalid={errors.linkedin ? true : undefined} value={form.linkedin} onChange={(e) => change("linkedin", e.target.value, "linkedin")} />
              {errors.linkedin && (
                <p id="linkedin-error" className="text-body-sm text-status-error mt-1.5">
                  Enter a link that starts with https://
                </p>
              )}
            </div>
          </div>
        </div>
      </form>
    </MentorWizardFrame>
  );
}
