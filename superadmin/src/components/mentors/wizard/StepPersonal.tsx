"use client";

import { useId } from "react";
import { Select } from "@/components/ui/Select";
import { TextField } from "@/components/ui/TextField";
import { INDIAN_STATES, LIMITS, type AddMentorProfile } from "@/lib/mentors/rules";
import { COUNTRY_CODES, cleanPhoneInput } from "@/lib/validation";
import { Req, StepCard } from "./parts";
import { initialsOf } from "@/lib/format";

/** What every wizard step receives from the wizard. */
export interface StepProps {
  profile: AddMentorProfile;
  /** Changes some fields (and clears the server's message for them). */
  set: (patch: Partial<AddMentorProfile>) => void;
  /** The message to show under a field, or undefined. */
  errorOf: (key: string) => string | undefined;
  /** Marks a field as touched (its error may now show). */
  touch: (key: string) => void;
}

const STATE_OPTIONS = INDIAN_STATES.map((s) => ({ value: s, label: s }));

/**
 * Step 1 — Personal details: photo (optional, PNG/JPG ≤ 2 MB), full name, email (= username),
 * phone, city, state, LinkedIn (optional, https linkedin.com).
 */
export function StepPersonal({ profile, set, errorOf, touch, photo, onPhoto }: StepProps & { photo: File | null; onPhoto: (file: File | null) => void }) {
  const photoId = useId();
  const phoneId = useId();
  const photoError = errorOf("photo");
  const phoneError = errorOf("phone");

  return (
    <StepCard title="Personal details">
      {/* Photo: initials until a file is chosen; the file is only checked here and sent on Create. */}
      <div className="flex flex-col gap-1.5">
        <span className="text-label-md text-on-surface">Photo (optional)</span>
        <div className="flex items-center gap-3">
          <div aria-hidden="true" className="w-14 h-14 rounded-full bg-primary-container text-on-primary text-title flex items-center justify-center shrink-0">
            {initialsOf(profile.fullName) || "?"}
          </div>
          <label
            htmlFor={photoId}
            className="h-11 px-4 inline-flex items-center rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md cursor-pointer focus-within:ring-2 focus-within:ring-primary-container/30"
          >
            {photo ? "Replace photo" : "Upload photo"}
            <input
              id={photoId}
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              aria-describedby={`${photoId}-help`}
              onChange={(e) => {
                onPhoto(e.target.files?.[0] ?? null);
                e.target.value = ""; // the same file can be picked again after a fix
              }}
            />
          </label>
          {photo && (
            <button type="button" className="h-11 px-3 rounded-lg text-label-md text-primary-container hover:bg-primary-soft" onClick={() => onPhoto(null)}>
              Remove
            </button>
          )}
        </div>
        {photo && <p className="text-body-sm text-on-surface-variant break-all">{photo.name}</p>}
        {photoError && <p className="text-body-sm text-status-error">{photoError}</p>}
        <p id={`${photoId}-help`} className="text-body-sm text-on-surface-variant">
          PNG or JPG, up to 2 MB.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <TextField
          label={<>Full name<Req /></>}
          value={profile.fullName}
          maxLength={LIMITS.nameMax}
          autoComplete="off"
          onChange={(e) => set({ fullName: e.target.value })}
          onBlur={() => touch("fullName")}
          error={errorOf("fullName")}
        />
        <TextField
          label={<>Email (username)<Req /></>}
          type="email"
          value={profile.email}
          maxLength={LIMITS.emailMax}
          autoComplete="off"
          onChange={(e) => set({ email: e.target.value })}
          onBlur={() => touch("email")}
          error={errorOf("email")}
        />
        {/* Phone: country code + number (India: 10 digits starting 6–9). */}
        <div>
          <label htmlFor={phoneId} className="block text-label-md text-on-surface mb-1.5">
            Phone<Req />
          </label>
          <div className="flex gap-2">
            <select
              aria-label="Country code"
              className="field cursor-pointer max-w-28"
              value={profile.countryCode}
              onChange={(e) => set({ countryCode: e.target.value })}
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              id={phoneId}
              type="tel"
              inputMode="numeric"
              className="field"
              maxLength={16}
              autoComplete="off"
              value={profile.phone}
              aria-invalid={phoneError ? true : undefined}
              aria-describedby={phoneError ? `${phoneId}-error` : undefined}
              onChange={(e) => set({ phone: cleanPhoneInput(e.target.value) })}
              onBlur={() => touch("phone")}
            />
          </div>
          {phoneError && (
            <p id={`${phoneId}-error`} className="text-body-sm text-status-error mt-1.5">
              {phoneError}
            </p>
          )}
        </div>
        <TextField
          label={<>City<Req /></>}
          value={profile.city}
          maxLength={LIMITS.cityMax}
          autoComplete="off"
          onChange={(e) => set({ city: e.target.value })}
          onBlur={() => touch("city")}
          error={errorOf("city")}
        />
        <Select
          label={<>State / UT<Req /></>}
          options={STATE_OPTIONS}
          placeholder="Select state"
          value={profile.state}
          onChange={(e) => set({ state: e.target.value })}
          onBlur={() => touch("state")}
          error={errorOf("state")}
        />
        <TextField
          label="LinkedIn (optional)"
          type="url"
          value={profile.linkedin}
          maxLength={LIMITS.linkMax}
          autoComplete="off"
          placeholder="https://www.linkedin.com/in/…"
          onChange={(e) => set({ linkedin: e.target.value })}
          onBlur={() => touch("linkedin")}
          error={errorOf("linkedin")}
        />
      </div>
    </StepCard>
  );
}
