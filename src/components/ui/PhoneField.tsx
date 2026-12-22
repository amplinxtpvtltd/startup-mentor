"use client";

import { useId } from "react";
import { COUNTRY_CODES, cleanPhoneInput } from "@/lib/validation";

/**
 * Phone number with a country-code dropdown (default +91).
 * While typing, anything except digits and spaces is removed.
 * The phone is verified later by a one-time code (SMS / WhatsApp).
 */
export function PhoneField({
  label,
  countryCode,
  phone,
  onCountryCodeChange,
  onPhoneChange,
  error,
  hint,
}: {
  label: string;
  countryCode: string;
  phone: string;
  onCountryCodeChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  error?: string;
  hint?: string;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      <label htmlFor={id} className="block text-label-md text-on-surface mb-1.5">
        {label}
      </label>
      <div className="flex gap-2">
        <select
          aria-label="Country code"
          value={countryCode}
          onChange={(event) => onCountryCodeChange(event.target.value)}
          className="field !w-auto shrink-0 pr-8 font-semibold cursor-pointer"
        >
          {COUNTRY_CODES.map((country) => (
            <option key={country.value} value={country.value}>
              {country.label}
            </option>
          ))}
        </select>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={15}
          placeholder="98765 43210"
          value={phone}
          onChange={(event) => onPhoneChange(cleanPhoneInput(event.target.value))}
          className="field flex-1 min-w-0"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
      </div>
      {hint && !error && (
        <p id={hintId} className="text-body-sm text-text-caption mt-1.5">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-body-sm text-status-error mt-1.5">
          {error}
        </p>
      )}
    </div>
  );
}
