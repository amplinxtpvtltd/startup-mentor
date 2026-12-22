"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { PhoneField } from "@/components/ui/PhoneField";
import { Select } from "@/components/ui/Select";
import { TextField } from "@/components/ui/TextField";
import { continueWithGoogle, registerWithEmail } from "@/lib/auth/api";
import type { Role } from "@/lib/auth/role";
import { loginPath, verifyEmailPath } from "@/lib/auth/routes";
import {
  DEFAULT_COUNTRY_CODE,
  isStrongPassword,
  isValidEmail,
  isValidName,
  isValidPhone,
} from "@/lib/validation";
import { CardBand, ScreenTitle } from "./AuthShell";
import { Divider } from "./Divider";
import { GoogleButton } from "./GoogleButton";
import { RoleSwitch } from "./RoleSwitch";
import { Segmented } from "./Segmented";
import { StepIndicator } from "./StepIndicator";
import { TermsCheckbox } from "./TermsCheckbox";

/** Words and small differences between the Startup and Mentor signup forms. */
const COPY: Record<Role, { title: string; subtitle: string; nameLabel: string; namePlaceholder: string; googleNote: string; loginPrompt: string }> = {
  startup: {
    title: "Register your Startup",
    subtitle: "Create your founder account",
    nameLabel: "Founder full name",
    namePlaceholder: "e.g. Priya Sharma",
    googleNote: "We'll use your Google name and email. You'll add your phone number next.",
    loginPrompt: "Already registered?",
  },
  mentor: {
    title: "Become a mentor",
    subtitle: "Share your experience with ConTech startups",
    nameLabel: "Full name",
    namePlaceholder: "e.g. Anil Mehta",
    googleNote: "Works with Gmail and Google Workspace company accounts.",
    loginPrompt: "Already a mentor?",
  },
};

/** "How did you hear about AmpliNxt?" choices (Mentor only, optional). */
const REFERRAL_OPTIONS = [
  { value: "linkedin", label: "LinkedIn" },
  { value: "colleague", label: "Colleague or friend" },
  { value: "event", label: "AmpliNxt event" },
  { value: "startup", label: "Invitation from a startup" },
  { value: "other", label: "Other" },
] as const;

const EMAIL_TYPE_OPTIONS = [
  { value: "personal", label: "Personal" },
  { value: "company", label: "Company" },
] as const;

type EmailType = "personal" | "company";

/** Values the form can be prefilled with (demo only). */
export interface SignupDefaults {
  fullName: string;
  email: string;
  emailType?: EmailType;
  organisation: string;
  countryCode: string;
  phone: string;
  password: string;
  acceptedTerms: boolean;
}

/** Which field has which error message. A missing key means "no error". */
type Errors = Partial<Record<"fullName" | "email" | "organisation" | "phone" | "password" | "confirmPassword" | "terms", string>>;

/**
 * Email signup form (PRD S-02 Startup, M-02 Mentor) with the Startup / Mentor switch.
 *
 * Steps: Create account -> verify email -> verify phone -> registration (Startup)
 * or onboarding (Mentor). "Sign up with Google" skips the email step.
 *
 * Mentor extras: Personal / Company email type, Organisation (company only) and
 * the optional "How did you hear about AmpliNxt?" question.
 *
 * The role chosen here is stored on the account and cannot be changed later.
 * The checks below are for quick feedback; the server repeats all of them.
 */
export function SignupForm({
  role,
  roleHrefs,
  defaults,
  googleError,
}: {
  role: Role;
  /** Ready-made signup address for each role, used by the switch. */
  roleHrefs: Record<Role, string>;
  /** Prefilled values (demo only). Leave out in production. */
  defaults?: SignupDefaults;
  /** Set when Google sign-in came back with a problem (read from the address). */
  googleError?: "failed" | "registered";
}) {
  const router = useRouter();
  const copy = COPY[role];
  const isMentor = role === "mentor";

  const [fullName, setFullName] = useState(defaults?.fullName ?? "");
  const [emailType, setEmailType] = useState<EmailType>(defaults?.emailType ?? "personal");
  const [email, setEmail] = useState(defaults?.email ?? "");
  const [organisation, setOrganisation] = useState(defaults?.organisation ?? "");
  const [countryCode, setCountryCode] = useState(defaults?.countryCode ?? DEFAULT_COUNTRY_CODE);
  const [phone, setPhone] = useState(defaults?.phone ?? "");
  const [password, setPassword] = useState(defaults?.password ?? "");
  const [confirmPassword, setConfirmPassword] = useState(defaults?.password ?? "");
  const [referral, setReferral] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(defaults?.acceptedTerms ?? false);

  const [errors, setErrors] = useState<Errors>({});
  const [emailTaken, setEmailTaken] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  /** Checks every field and returns the error messages (empty object = all good). */
  function validate(): Errors {
    const found: Errors = {};
    if (!isValidName(fullName)) found.fullName = "Enter your full name (2–80 characters).";
    if (!isValidEmail(email)) found.email = "Enter a valid email address.";
    if (isMentor && emailType === "company" && organisation.trim() === "") {
      found.organisation = "Enter your organisation name.";
    }
    if (!isValidPhone(countryCode, phone)) found.phone = isMentor ? "Enter a valid phone number." : "Enter a valid mobile number.";
    if (!isStrongPassword(password)) found.password = "Password doesn't meet the requirements above.";
    if (confirmPassword === "" || confirmPassword !== password) found.confirmPassword = "Passwords don't match.";
    if (!acceptedTerms) found.terms = "Please accept the Terms of Use and Privacy Policy.";
    return found;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setEmailTaken(false);
    if (Object.keys(found).length > 0) {
      // Move the cursor to the first field with a problem.
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    setBusy(true);
    try {
      const result = await registerWithEmail({
        role,
        fullName: fullName.trim(),
        email: email.trim(),
        emailType: isMentor ? emailType : undefined,
        organisation: isMentor && emailType === "company" ? organisation.trim().slice(0, 120) : undefined,
        countryCode,
        phone,
        password,
        referral: isMentor && referral ? referral : undefined,
      });
      if (result.status === "email_taken") {
        setEmailTaken(true);
        setBusy(false);
        return;
      }
      router.push(verifyEmailPath(role));
    } catch {
      setErrors({ email: "Something went wrong. Please try again." });
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setBusy(true);
    setGoogleFailed(false);
    try {
      const { next } = await continueWithGoogle({ role, intent: "signup" });
      router.push(next);
    } catch {
      setGoogleFailed(true);
      setBusy(false);
    }
  }

  const errorCount = Object.keys(errors).length;
  const emailError = emailTaken ? "This email is already registered." : errors.email;
  const emailLabel = isMentor && emailType === "personal" ? "Email" : "Work email";

  return (
    <>
      <RoleSwitch role={role} hrefs={roleHrefs} />
      <StepIndicator flow="email" current={1} label="Signup progress" />
      <ScreenTitle title={copy.title}>{copy.subtitle}</ScreenTitle>

      {/* Summary of problems, shown after a failed submit. */}
      {errorCount > 0 && (
        <Alert className="mb-6 items-center">Fix {errorCount} {errorCount === 1 ? "field" : "fields"} to continue.</Alert>
      )}

      {/* Google problems (read from the address after the Google redirect, or from a failed click). */}
      {(googleError === "failed" || googleFailed) && (
        <Alert className="mb-4" title="Google sign-in was cancelled or failed">
          Please try again.
        </Alert>
      )}
      {googleError === "registered" && (
        <Alert tone="warning" className="mb-4">
          This Google account is already registered.{" "}
          <Link href={loginPath(role)} className="underline font-semibold hover:opacity-80">
            Login instead?
          </Link>
        </Alert>
      )}

      <GoogleButton onClick={handleGoogle} disabled={busy}>
        Sign up with Google
      </GoogleButton>
      <p className="text-body-sm text-text-caption text-center mt-2 px-2">{copy.googleNote}</p>

      <Divider>or sign up with email</Divider>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField
          label={copy.nameLabel}
          name="fullName"
          autoComplete="name"
          maxLength={80}
          placeholder={copy.namePlaceholder}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          error={errors.fullName}
        />

        {isMentor && (
          <Segmented
            legend="Email type"
            options={EMAIL_TYPE_OPTIONS}
            value={emailType}
            onChange={setEmailType}
          />
        )}

        <TextField
          label={emailLabel}
          type="email"
          name="email"
          autoComplete="email"
          maxLength={254}
          placeholder={isMentor ? "name@example.com" : "founder@startup.com"}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setEmailTaken(false);
          }}
          error={emailError}
          errorExtra={
            emailTaken && (
              <Link href={loginPath(role)} className="font-semibold text-secondary hover:text-primary hover:underline ml-1">
                Login instead?
              </Link>
            )
          }
        />

        {/* Organisation: only for a Mentor with a company email. It prefills onboarding step 2. */}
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
          label={isMentor ? "Phone number" : "Mobile number"}
          countryCode={countryCode}
          phone={phone}
          onCountryCodeChange={setCountryCode}
          onPhoneChange={setPhone}
          error={errors.phone}
        />

        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          showStrength
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
        />

        <PasswordField
          label="Confirm password"
          name="confirmPassword"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          error={errors.confirmPassword}
        />

        {isMentor && (
          <Select
            label={
              <>
                How did you hear about AmpliNxt? <span className="text-text-caption font-normal">(optional)</span>
              </>
            }
            options={REFERRAL_OPTIONS}
            placeholder="Select an option"
            value={referral}
            onChange={(event) => setReferral(event.target.value)}
          />
        )}

        <TermsCheckbox checked={acceptedTerms} onChange={setAcceptedTerms} error={errors.terms} />

        <PrimaryButton loading={busy} className="mt-2">
          Create account
        </PrimaryButton>
      </form>

      <CardBand>
        <p className="text-body-md text-text-caption">
          {copy.loginPrompt}
          <Link href={loginPath(role)} className="text-label-md text-primary-container hover:text-primary hover:underline ml-1">
            Login
          </Link>
        </p>
      </CardBand>
    </>
  );
}
