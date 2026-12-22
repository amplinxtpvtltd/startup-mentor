"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PhoneField } from "@/components/ui/PhoneField";
import { TextField } from "@/components/ui/TextField";
import { completeGoogleSignup } from "@/lib/auth/api";
import type { Role } from "@/lib/auth/role";
import { signupPath, verifyPhonePath } from "@/lib/auth/routes";
import type { GoogleProfile } from "@/lib/auth/types";
import { DEFAULT_COUNTRY_CODE, isValidName, isValidPhone } from "@/lib/validation";
import { CardBand, ScreenTitle } from "./AuthShell";
import { GoogleMark } from "./GoogleButton";
import { Segmented } from "./Segmented";
import { StepIndicator } from "./StepIndicator";
import { TermsCheckbox } from "./TermsCheckbox";

const EMAIL_TYPE_OPTIONS = [
  { value: "personal", label: "Personal" },
  { value: "company", label: "Company" },
] as const;

type EmailType = "personal" | "company";
type Errors = Partial<Record<"fullName" | "organisation" | "phone" | "terms", string>>;

/**
 * "Complete signup" for people who used Google (PRD S-02a Startup, M-03 Mentor).
 *
 * Google gives us a name and an email but no phone number and no consent, so
 * this screen collects them. The name can be edited; the email is read-only
 * because Google has already verified it (so there is no email-code step).
 *
 * Mentor extra: Email type starts as "Company" for a Google Workspace account and
 * "Personal" for Gmail (the person can change it). Company shows Organisation.
 *
 * The role was chosen on the signup page and is part of the page address.
 */
export function CompleteSignupForm({
  role,
  profile,
  defaults,
}: {
  role: Role;
  /** What Google returned. In production this comes from the server session. */
  profile: GoogleProfile;
  /** Prefilled phone and consent (demo only). Leave out in production. */
  defaults?: { countryCode: string; phone: string; acceptedTerms: boolean };
}) {
  const router = useRouter();
  const isMentor = role === "mentor";

  const [fullName, setFullName] = useState(profile.name);
  const [emailType, setEmailType] = useState<EmailType>(profile.isWorkspace ? "company" : "personal");
  const [organisation, setOrganisation] = useState(profile.organisation ?? "");
  const [countryCode, setCountryCode] = useState(defaults?.countryCode ?? DEFAULT_COUNTRY_CODE);
  const [phone, setPhone] = useState(defaults?.phone ?? "");
  const [acceptedTerms, setAcceptedTerms] = useState(defaults?.acceptedTerms ?? false);

  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  function validate(): Errors {
    const found: Errors = {};
    if (!isValidName(fullName)) found.fullName = "Enter your full name (2–80 characters).";
    if (isMentor && emailType === "company" && organisation.trim() === "") {
      found.organisation = "Enter your organisation name.";
    }
    if (!isValidPhone(countryCode, phone)) found.phone = "Enter a valid mobile number.";
    if (!acceptedTerms) found.terms = "Please accept the Terms of Use and Privacy Policy.";
    return found;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFailed(false);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    setBusy(true);
    try {
      await completeGoogleSignup({
        role,
        fullName: fullName.trim(),
        emailType: isMentor ? emailType : undefined,
        organisation: isMentor && emailType === "company" ? organisation.trim().slice(0, 120) : undefined,
        countryCode,
        phone,
      });
      router.push(verifyPhonePath(role, "google"));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <>
      <StepIndicator flow="google" current={1} label="Signup progress" />
      <ScreenTitle title={isMentor ? "Finish creating your mentor account" : "Complete your signup"}>
        Just a few more details to set up your account.
      </ScreenTitle>

      {failed && <Alert title="Something went wrong">We could not save your details. Please try again.</Alert>}

      {/* Which Google account is in use */}
      <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl sm:rounded-lg bg-surface-container-low mb-6">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-surface-container-lowest flex items-center justify-center shrink-0 shadow-sm">
            <GoogleMark className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="block text-label-sm text-text-caption uppercase tracking-wider">Signed in with Google</span>
            <span className="block text-label-md text-text-heading truncate">{profile.email}</span>
          </div>
        </div>
        <Icon name="check_circle" size={20} filled className="text-status-success shrink-0" />
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField
          label={isMentor ? "Full name" : "Founder full name"}
          labelNote="From Google · editable"
          name="fullName"
          autoComplete="name"
          maxLength={80}
          trailingIcon="edit"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          error={errors.fullName}
        />

        {/* Read-only: Google already verified this address. */}
        <TextField
          label="Email address"
          labelNote="From Google"
          type="email"
          name="email"
          readOnly
          aria-readonly="true"
          trailingIcon="lock"
          value={profile.email}
          onChange={() => undefined}
        />

        {isMentor && <Segmented legend="Email type" options={EMAIL_TYPE_OPTIONS} value={emailType} onChange={setEmailType} />}

        {isMentor && emailType === "company" && (
          <TextField
            label="Organisation"
            name="organisation"
            autoComplete="organization"
            maxLength={120}
            placeholder="Company name"
            value={organisation}
            onChange={(event) => setOrganisation(event.target.value)}
            error={errors.organisation}
          />
        )}

        <PhoneField
          label="Mobile number"
          countryCode={countryCode}
          phone={phone}
          onCountryCodeChange={setCountryCode}
          onPhoneChange={setPhone}
          hint="We'll send a code by SMS to verify this number."
          error={errors.phone}
        />

        <TermsCheckbox checked={acceptedTerms} onChange={setAcceptedTerms} error={errors.terms} />

        <PrimaryButton loading={busy} className="mt-2">
          Continue
        </PrimaryButton>
      </form>

      <CardBand>
        <Link href={signupPath(role)} className="text-label-md text-secondary hover:text-primary hover:underline">
          Use a different Google account
        </Link>
      </CardBand>
    </>
  );
}
