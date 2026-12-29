"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { isValidEmail } from "@/lib/validation";
import { startupRoutes } from "@/lib/portal/routes";
import { TEAM_SIZES } from "@/lib/startup/options";
import { EMPTY_FOUNDER, isLinkedInUrl, MAX_FOUNDERS, MAX_MEMBERS, saveRegistrationDraft, uploadWizardPhoto, type FounderDraft, type Step2Draft, type VerifiedAccount } from "@/lib/startup/registration";
import { useAutosave } from "@/lib/useAutosave";
import { WizardFrame } from "./WizardFrame";

const saveStep2 = (data: Step2Draft) => saveRegistrationDraft(2, data);

const TITLE = "Founders & team";
const SUBTITLE = "Tell us who is building your startup.";
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** Initials from a name ("Jane Doe" -> "JD"). */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase();
}
/** An Indian mobile number: ten digits starting with 6 to 9 (spaces are allowed while typing). */
const isMobile = (value: string) => /^[6-9]\d{9}$/.test(value.replace(/\s/g, ""));
/** Shows digits as "98765 43210" while typing. */
function formatMobile(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  return digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
}

/** A row with a stable key (so removing a row never mixes up what is typed in the others). */
type FounderRow = FounderDraft & { key: number };
type MemberRow = { name: string; role: string; key: number };
type FieldErrors = Record<string, string>;

/** A copy of a row without its `key` (the key is only for the screen, not for the saved draft). */
function withoutKey<T extends { key: number }>(row: T): Omit<T, "key"> {
  const copy: Partial<T> = { ...row };
  delete copy.key;
  return copy as Omit<T, "key">;
}

/**
 * Step 2 of the registration wizard: Founders & team (Startup PRD S-07).
 * Starts from the draft the server saved, or from one empty founder row.
 */
export function Step2Form({
  account,
  serverDraft,
  photoUrls,
}: {
  account: VerifiedAccount;
  serverDraft: Step2Draft;
  /** Short-lived links to the saved photos, by storage path. */
  photoUrls: Record<string, string>;
}) {
  const router = useRouter();
  const nextKey = useRef(100);
  // Founder 1 is always the signed-up person, with the email and mobile of the account.
  const [founders, setFounders] = useState<FounderRow[]>(() =>
    (serverDraft.founders.length ? serverDraft.founders : [EMPTY_FOUNDER]).map((f, i) => ({ ...f, ...(i === 0 ? account : {}), key: i })),
  );
  const [teamSize, setTeamSize] = useState(serverDraft.teamSize);
  const [members, setMembers] = useState<MemberRow[]>(() => serverDraft.members.map((m, i) => ({ ...m, key: 50 + i })));
  const [errors, setErrors] = useState<FieldErrors>({});
  // What is saved: the form without the row keys. Founder 1's verified email and mobile are always the account's.
  const draft = useMemo<Step2Draft>(
    () => ({
      founders: founders.map((row, i) => (i === 0 ? { ...withoutKey(row), email: account.email, phone: account.phone } : withoutKey(row))),
      teamSize,
      members: members.map(withoutKey),
    }),
    [founders, teamSize, members, account],
  );
  const { saving, failed, saveNow } = useAutosave(saveStep2, draft);

  const clearError = (id: string) => setErrors((current) => (current[id] ? { ...current, [id]: "" } : current));

  function updateFounder(key: number, field: keyof FounderDraft, value: string) {
    setFounders((rows) => rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
    clearError(`f${key}-${field}`);
  }

  /** All answers are fine: save them (without the empty member rows), then open step 3. When saving fails the founder stays here. */
  const [leaving, setLeaving] = useState(false);
  async function goNext(final: Step2Draft) {
    setLeaving(true);
    if (await saveNow(final)) router.push(startupRoutes.registerStep(3));
    else setLeaving(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: FieldErrors = {};
    founders.forEach((f, i) => {
      const linkedin = f.linkedin.trim();
      if (f.name.trim().length < 2) found[`f${f.key}-name`] = "Enter the founder's full name.";
      if (f.role.trim().length < 2) found[`f${f.key}-role`] = "Enter the founder's role.";
      if (!isValidEmail(f.email)) found[`f${f.key}-email`] = "Enter a valid email address.";
      if (i > 0 && !isMobile(f.phone)) found[`f${f.key}-phone`] = "Enter a valid 10-digit mobile number."; // required for every founder
      if (linkedin !== "" && !isLinkedInUrl(linkedin)) found[`f${f.key}-linkedin`] = "Enter a link like https://linkedin.com/in/your-name";
    });
    if (!teamSize) found["team-size"] = "Select your team size.";
    // Empty optional member rows are simply dropped; half-filled rows are errors.
    const kept = members.filter((m) => !(m.name.trim() === "" && m.role.trim() === ""));
    kept.forEach((m) => {
      if (m.name.trim().length < 2) found[`m${m.key}-name`] = "Enter a name.";
      if (m.role.trim().length < 2) found[`m${m.key}-role`] = "Enter a role.";
    });
    setMembers(kept);
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      requestAnimationFrame(() => {
        const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.focus();
        first?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }
    void goNext({ ...draft, members: kept.map(withoutKey) });
  }

  return (
    <WizardFrame step={2} title={TITLE} subtitle={SUBTITLE} saving={saving} failed={failed} saveNow={saveNow} nextBusy={leaving}>
      <form id="step-form" onSubmit={handleSubmit} noValidate>
        {/* ===== Founders (at least 1) ===== */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-headline-sm text-text-heading flex items-center gap-2">
            <Icon name="groups" size={22} className="text-primary-container" />
            Founders
          </h2>
          <span className="text-body-sm text-text-caption">At least 1 required</span>
        </div>
        <div className="space-y-4">
          {founders.map((founder, index) => (
            <FounderCard
              key={founder.key}
              founder={founder}
              index={index}
              locked={index === 0}
              account={account}
              savedPhotoUrl={photoUrls[founder.photoPath]}
              errors={errors}
              onChange={(field, value) => updateFounder(founder.key, field, field === "phone" ? formatMobile(value) : value)}
              onRemove={() => setFounders((rows) => rows.filter((row) => row.key !== founder.key))}
            />
          ))}
        </div>
        <button
          type="button"
          disabled={founders.length >= MAX_FOUNDERS}
          onClick={() => setFounders((rows) => [...rows, { ...EMPTY_FOUNDER, key: nextKey.current++ }])}
          className="mt-4 w-full h-12 sm:h-11 rounded-xl sm:rounded-lg border border-dashed border-outline-variant text-label-md text-primary-container hover:bg-surface-container-low flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Icon name="person_add" size={20} />
          Add founder
        </button>

        <div className="my-8 h-px bg-border-subtle" />

        {/* ===== Team size ===== */}
        <div className="max-w-sm">
          <label htmlFor="team-size" className="block text-label-md text-on-surface mb-1.5">
            Team size{" "}
            <span className="text-status-error" aria-hidden="true">
              *
            </span>
          </label>
          <select
            id="team-size"
            name="teamSize"
            className="field cursor-pointer"
            required
            aria-describedby="team-size-hint"
            aria-invalid={errors["team-size"] ? true : undefined}
            value={teamSize}
            onChange={(e) => {
              setTeamSize(e.target.value);
              clearError("team-size");
            }}
          >
            <option value="">Select team size</option>
            {Object.entries(TEAM_SIZES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <p id="team-size-hint" className="text-body-sm text-text-caption mt-1.5">
            Full-time, including founders.
          </p>
          {errors["team-size"] && <p className="text-body-sm text-status-error mt-1.5">{errors["team-size"]}</p>}
        </div>

        <div className="my-8 h-px bg-border-subtle" />

        {/* ===== Key members (optional) ===== */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-headline-sm text-text-heading">Key team members</h2>
          <span className="text-body-sm text-text-caption">Optional</span>
        </div>
        <div className="space-y-3">
          {members.map((member) => (
            <div key={member.key} className="flex items-start gap-2 sm:gap-3 p-3 rounded-xl bg-surface-container-low">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 flex-1 min-w-0">
                {(["name", "role"] as const).map((field) => {
                  const id = `m${member.key}-${field}`;
                  return (
                    <div key={field}>
                      <label htmlFor={id} className="sr-only">
                        {field === "name" ? "Member name" : "Member role"}
                      </label>
                      <input
                        id={id}
                        type="text"
                        className="field"
                        maxLength={field === "name" ? 80 : 60}
                        placeholder={field === "name" ? "Name" : "Role, e.g. Head of BIM"}
                        autoComplete="off"
                        aria-invalid={errors[id] ? true : undefined}
                        value={member[field]}
                        onChange={(e) => {
                          setMembers((rows) => rows.map((row) => (row.key === member.key ? { ...row, [field]: e.target.value } : row)));
                          clearError(id);
                        }}
                      />
                      {errors[id] && <p className="text-body-sm text-status-error mt-1">{errors[id]}</p>}
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                aria-label={`Remove ${member.name.trim() || "member"}`}
                onClick={() => setMembers((rows) => rows.filter((row) => row.key !== member.key))}
                className="w-10 h-12 sm:h-[42px] rounded-lg flex items-center justify-center text-text-caption hover:text-status-error hover:bg-error-container/40 shrink-0"
              >
                <Icon name="close" size={20} />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={members.length >= MAX_MEMBERS}
          onClick={() => setMembers((rows) => [...rows, { key: nextKey.current++, name: "", role: "" }])}
          className="mt-3 h-11 px-4 rounded-lg bg-surface-container-low hover:bg-[#e6eeff] text-label-md text-primary-container inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Icon name="add" size={18} />
          Add member
        </button>
      </form>
    </WizardFrame>
  );
}

/**
 * One founder card: photo (optional), full name, role, work email, mobile number, LinkedIn.
 * Founder 1 is the signed-up person: the email and mobile were verified at signup, so they are locked here,
 * and the card cannot be removed (this also keeps the minimum of one founder).
 */
function FounderCard({
  founder,
  index,
  locked,
  account,
  savedPhotoUrl,
  errors,
  onChange,
  onRemove,
}: {
  founder: FounderRow;
  index: number;
  locked: boolean;
  account: VerifiedAccount;
  /** Link to the photo saved earlier, if any. */
  savedPhotoUrl?: string;
  errors: FieldErrors;
  onChange: (field: keyof FounderDraft, value: string) => void;
  onRemove: () => void;
}) {
  const [photo, setPhoto] = useState<string | null>(savedPhotoUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const urlRef = useRef<string | null>(null);
  // Free the temporary photo link when the card goes away.
  useEffect(() => () => (urlRef.current ? URL.revokeObjectURL(urlRef.current) : undefined), []);

  /** Uploads the photo to private storage; the draft keeps its place. The card shows it only when that worked. */
  async function takePhoto(file: File | undefined) {
    if (!file || uploading) return;
    setPhotoError("");
    if (!["image/png", "image/jpeg"].includes(file.type)) return setPhotoError("Use a JPG or PNG file.");
    if (file.size > MAX_PHOTO_BYTES) return setPhotoError("Photo is larger than 2 MB.");
    setUploading(true);
    try {
      onChange("photoPath", await uploadWizardPhoto(file));
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(file);
      setPhoto(urlRef.current);
    } catch {
      setPhotoError("The photo could not be uploaded. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  const id = (field: string) => `f${founder.key}-${field}`;
  const email = locked ? account.email : founder.email;
  const phone = locked ? account.phone : founder.phone;
  const lockedClass = locked ? "bg-surface-container-low text-on-surface-variant cursor-not-allowed" : "";
  const req = (
    <span className="text-status-error" aria-hidden="true">
      *
    </span>
  );
  const err = (field: string) => errors[id(field)] && <p className="text-body-sm text-status-error mt-1.5">{errors[id(field)]}</p>;

  return (
    <div className="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="relative w-14 h-14 rounded-full bg-surface-container-low overflow-hidden flex items-center justify-center shrink-0">
          <span className="text-title text-primary-container">{initials(founder.name)}</span>
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element -- a temporary browser link, not a site image
            <img src={photo} alt={`Photo of ${founder.name || "founder"}`} className="absolute inset-0 w-full h-full object-cover" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-title text-text-heading">
            <span>{`Founder ${index + 1}`}</span>{" "}
            {locked && <span className="ml-1 align-middle text-label-sm uppercase tracking-wider text-secondary bg-surface-container-low px-1.5 py-0.5 rounded">You</span>}
          </p>
          <button type="button" onClick={() => input.current?.click()} className="text-body-sm text-primary-container hover:underline inline-flex items-center gap-1">
            <Icon name="photo_camera" size={14} />
            <span>{uploading ? "Uploading…" : photo ? "Change photo" : "Add photo"}</span>
          </button>
          <span className="text-body-sm text-text-caption"> · JPG or PNG, max 2 MB</span>
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              void takePhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {photoError && <p className="text-body-sm text-status-error mt-1">{photoError}</p>}
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${founder.name.trim() || `founder ${index + 1}`}`}
          className={`w-9 h-9 rounded-lg flex items-center justify-center text-text-caption hover:text-status-error hover:bg-error-container/40 shrink-0 ${locked ? "invisible" : ""}`}
        >
          <Icon name="delete" size={20} />
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor={id("name")} className="block text-label-md text-on-surface mb-1.5">Full name {req}</label>
          <input id={id("name")} type="text" className="field" required minLength={2} maxLength={80} autoComplete="off" aria-invalid={errors[id("name")] ? true : undefined} value={founder.name} onChange={(e) => onChange("name", e.target.value)} />
          {err("name")}
        </div>
        <div>
          <label htmlFor={id("role")} className="block text-label-md text-on-surface mb-1.5">Role {req}</label>
          <input id={id("role")} type="text" className="field" required maxLength={60} placeholder="e.g. Co-founder & CEO" autoComplete="off" aria-invalid={errors[id("role")] ? true : undefined} value={founder.role} onChange={(e) => onChange("role", e.target.value)} />
          {err("role")}
        </div>
        <div>
          <label htmlFor={id("email")} className="block text-label-md text-on-surface mb-1.5">Work email {req}</label>
          <input id={id("email")} type="email" className={`field ${lockedClass}`} required maxLength={254} autoComplete="off" readOnly={locked} aria-invalid={errors[id("email")] ? true : undefined} value={email} onChange={(e) => onChange("email", e.target.value)} />
          {err("email")}
        </div>
        {/* Mobile: required for every founder so AmpliNxt can reach whoever is the primary contact (step 6). +91 is fixed for India. */}
        <div>
          <label htmlFor={id("phone")} className="block text-label-md text-on-surface mb-1.5">Mobile number {req}</label>
          <div className="flex gap-2">
            <span className="field w-auto! shrink-0 flex items-center text-on-surface-variant bg-surface-container-low" aria-hidden="true">+91</span>
            <input id={id("phone")} type="tel" inputMode="numeric" className={`field flex-1 min-w-0 ${lockedClass}`} required maxLength={11} placeholder="98765 43210" autoComplete="off" readOnly={locked} aria-invalid={errors[id("phone")] ? true : undefined} value={phone} onChange={(e) => onChange("phone", e.target.value)} />
          </div>
          {err("phone")}
        </div>
        {/* Founder 1 only: email and mobile come from the verified signup and cannot be changed here. */}
        {locked && (
          <p className="md:col-span-2 -mt-2 text-body-sm text-text-caption flex items-center gap-1">
            <Icon name="lock" size={16} />
            Email and mobile number were verified at signup and can&apos;t be changed here.
          </p>
        )}
        <div>
          <label htmlFor={id("linkedin")} className="flex items-center justify-between text-label-md text-on-surface mb-1.5">
            <span>LinkedIn profile</span>
            <span className="text-body-sm text-text-caption">Optional</span>
          </label>
          <input id={id("linkedin")} type="url" className="field" maxLength={200} placeholder="https://linkedin.com/in/name" autoComplete="off" aria-invalid={errors[id("linkedin")] ? true : undefined} value={founder.linkedin} onChange={(e) => onChange("linkedin", e.target.value)} />
          {err("linkedin")}
        </div>
      </div>
    </div>
  );
}
