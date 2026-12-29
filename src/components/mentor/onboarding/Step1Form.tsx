"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { PhoneField } from "@/components/ui/PhoneField";
import { isLinkedIn } from "@/lib/mentor/profile";
import { EMPTY_STEP1, newestDraft, PHOTO_MAX_BYTES, PHOTO_TYPES, saveMentorPhoto, saveOnboardingDraft, type MentorStep1Draft, type OnboardingAccount } from "@/lib/mentor/onboarding";
import { mentorRoutes } from "@/lib/portal/routes";
import { STATES } from "@/lib/startup/options";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
import { isValidPhone } from "@/lib/validation";
import { MentorWizardFrame } from "./MentorWizardFrame";

const saveStep1 = (data: MentorStep1Draft) => saveOnboardingDraft("step1", data);
const TITLE = "Personal details";
const SUBTITLE = "Startups see these details on your mentor profile.";

/** A full name such as "First Last" becomes "FL". */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0] ?? "").charAt(0) + (parts.length > 1 ? (parts[parts.length - 1] ?? "").charAt(0) : "")).toUpperCase() || "?";
}

type Errors = { fullName?: boolean; city?: boolean; state?: boolean; linkedin?: boolean; phone?: boolean; photo?: string };

/**
 * Step 1 of the Mentor onboarding: Personal details (Mentor PRD M-09).
 * A mentor who signed up typed a phone number there, so it is read-only. A mentor who accepted an invitation has
 * none yet and types it here. `savedPhotoUrl` is a short-lived link to the photo saved earlier.
 */
export function Step1Form({ account, serverDraft, savedPhotoUrl }: { account: OnboardingAccount; serverDraft: MentorStep1Draft | null; savedPhotoUrl: string | null }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <MentorWizardFrame step={1} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={false} savedAt={null}>
        <div className="h-96" aria-hidden="true" />
      </MentorWizardFrame>
    );
  }
  return <Step1Editor account={account} serverDraft={serverDraft} savedPhotoUrl={savedPhotoUrl} />;
}

function Step1Editor({ account, serverDraft, savedPhotoUrl }: { account: OnboardingAccount; serverDraft: MentorStep1Draft | null; savedPhotoUrl: string | null }) {
  const router = useRouter();
  // Start from the draft the server sent; otherwise empty, with the name from the signed-in account.
  const [form, setForm] = useState<MentorStep1Draft>(() => newestDraft("step1", serverDraft) ?? { ...EMPTY_STEP1, fullName: account.fullName });
  const [errors, setErrors] = useState<Errors>({});
  const [photoUrl, setPhotoUrl] = useState<string | null>(savedPhotoUrl);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { saving, savedAt, failed, saveNow } = useAutosave(saveStep1, form);
  const photoInput = useRef<HTMLInputElement>(null);
  const urlRef = useRef<string | null>(null);

  // Free the temporary photo link when the screen closes.
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const errorCount = Object.entries(errors).filter(([key, on]) => on && key !== "photo").length;
  const clear = (key: keyof Errors) => setErrors((current) => ({ ...current, [key]: undefined }));

  function change<K extends keyof MentorStep1Draft>(key: K, value: MentorStep1Draft[K], errorKey: keyof Errors) {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[errorKey]) clear(errorKey);
  }

  /** Optional photo: PNG or JPG up to 2 MB. It is uploaded to private storage as soon as it is picked. */
  async function pickPhoto(file: File | undefined) {
    if (photoInput.current) photoInput.current.value = ""; // the same file can be picked again
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type) || file.size > PHOTO_MAX_BYTES) {
      setErrors((current) => ({ ...current, photo: "File must be PNG or JPG up to 2 MB." }));
      return;
    }
    clear("photo");
    setPhotoBusy(true);
    try {
      await saveMentorPhoto(file);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(file); // shown from the picked file, no download needed
      setPhotoUrl(urlRef.current);
    } catch {
      setErrors((current) => ({ ...current, photo: "We couldn't upload your photo. Try again." }));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    setPhotoBusy(true);
    try {
      await saveMentorPhoto(null);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
      setPhotoUrl(null);
      clear("photo");
    } catch {
      setErrors((current) => ({ ...current, photo: "We couldn't remove your photo. Try again." }));
    } finally {
      setPhotoBusy(false);
    }
  }

  /** All answers are fine: save them, then open step 2. When saving fails the mentor stays here and sees the warning. */
  async function goNext() {
    setLeaving(true);
    if (await saveNow()) router.push(mentorRoutes.onboardingStep(2));
    else setLeaving(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const linkedin = form.linkedin.trim();
    const found: Errors = {
      fullName: form.fullName.trim().length < 2,
      city: form.city.trim().length < 2,
      state: !form.state,
      linkedin: linkedin !== "" && !isLinkedIn(linkedin),
      phone: !account.phone && !isValidPhone(form.phoneCountry, form.phone),
    };
    setErrors(found);
    if (!Object.values(found).some(Boolean)) {
      void goNext(); // the photo is optional: a failed upload does not stop anybody
      return;
    }
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (!first) return;
      first.focus();
      first.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <MentorWizardFrame step={1} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={saving} savedAt={savedAt} failed={failed} saveNow={saveNow} nextBusy={leaving} errorCount={errorCount}>
      <form id="step-form" onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">
          {/* Left column (larger screens) / top (phones): photo */}
          <div className="md:col-span-4 flex md:flex-col items-center md:items-start gap-4">
            <span id="photo-label" className="hidden md:block text-label-md text-on-surface">
              Photo <span className="text-body-sm text-text-caption font-normal">(optional)</span>
            </span>
            <input ref={photoInput} id="photo-input" type="file" accept="image/png,image/jpeg" className="sr-only" aria-labelledby="photo-label" aria-describedby="photo-hint photo-error" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
            {/* Avatar: initials until a photo is picked; the camera button opens the file picker */}
            <div className="relative shrink-0">
              <div className={`w-16 h-16 md:w-28 md:h-28 rounded-full bg-linear-to-br from-surface-container-high to-[#acedfa] flex items-center justify-center overflow-hidden shadow-sm ${errors.photo ? "shadow-[0_0_0_2px_#DC2626]" : ""}`}>
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a local preview or a short-lived signed link; next/image cannot optimise it
                  <img src={photoUrl} alt="Your photo" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[22px] md:text-[36px] font-bold text-primary select-none">{initialsOf(form.fullName)}</span>
                )}
              </div>
              <button type="button" aria-label="Upload photo" disabled={photoBusy} onClick={() => photoInput.current?.click()} className="absolute -bottom-1 -right-1 md:bottom-1 md:right-1 w-7 h-7 md:w-8 md:h-8 rounded-full bg-primary-container text-on-primary flex items-center justify-center shadow-md hover:bg-primary-hover">
                <span className="md:hidden"><Icon name="photo_camera" size={16} /></span>
                <span className="hidden md:inline"><Icon name="photo_camera" size={18} /></span>
              </button>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <button type="button" disabled={photoBusy} onClick={() => photoInput.current?.click()} className="inline-flex items-center gap-1 text-label-md text-primary-container hover:text-primary hover:underline disabled:opacity-60">
                  <Icon name={photoBusy ? "progress_activity" : "upload"} size={16} className={photoBusy ? "animate-spin" : ""} />
                  <span aria-live="polite">{photoBusy ? "Saving photo…" : photoUrl ? "Change photo" : "Upload photo"}</span>
                </button>
                {photoUrl && !photoBusy && (
                  <button type="button" onClick={() => void removePhoto()} className="text-label-md text-text-caption hover:text-status-error hover:underline">
                    Remove
                  </button>
                )}
              </div>
              <p id="photo-hint" className="text-body-sm text-text-caption mt-1">PNG or JPG, up to 2 MB</p>
              {errors.photo && (
                <p id="photo-error" className="text-body-sm text-status-error mt-1 flex items-center gap-1">
                  <Icon name="error" size={14} filled />
                  <span>{errors.photo}</span>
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

            {/* Phone: typed at signup and read-only here, or asked now when the account has none (invited mentors) */}
            {!account.phone ? (
              <PhoneField
                label="Phone *"
                countryCode={form.phoneCountry}
                phone={form.phone}
                onCountryCodeChange={(value) => change("phoneCountry", value, "phone")}
                onPhoneChange={(value) => change("phone", value, "phone")}
                error={errors.phone ? (form.phoneCountry === "+91" ? "Enter a 10-digit mobile number." : "Enter a valid phone number.") : undefined}
                hint="Only AmpliNxt sees your phone number, never the startups."
              />
            ) : (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="phone" className="text-label-md text-on-surface">
                  Phone
                </label>
                {account.phoneVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-success/10 text-status-success text-label-sm">
                    <Icon name="check_circle" size={14} filled />
                    Verified
                  </span>
                )}
              </div>
              <div className="relative">
                <input id="phone" name="phone" type="tel" className="field pr-11! text-on-surface-variant" readOnly aria-describedby="phone-hint" value={account.phone} />
                <Icon name="lock" size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-caption pointer-events-none" />
              </div>
              <p id="phone-hint" className="text-body-sm text-text-caption mt-1.5">
                {account.phoneVerified ? "Verified at signup." : "From your signup."} Contact AmpliNxt to change it.
              </p>
            </div>
            )}

            {/* LinkedIn profile: optional. If filled, it must be an https linkedin.com link. */}
            <div>
              <label htmlFor="linkedin" className="block text-label-md text-on-surface mb-1.5">
                LinkedIn profile
              </label>
              <input id="linkedin" name="linkedin" type="url" className="field" maxLength={200} placeholder="https://www.linkedin.com/in/your-name" aria-describedby="linkedin-error" aria-invalid={errors.linkedin ? true : undefined} value={form.linkedin} onChange={(e) => change("linkedin", e.target.value, "linkedin")} />
              {errors.linkedin && (
                <p id="linkedin-error" className="text-body-sm text-status-error mt-1.5">
                  Enter a link like https://www.linkedin.com/in/your-name
                </p>
              )}
            </div>
          </div>
        </div>
      </form>
    </MentorWizardFrame>
  );
}
