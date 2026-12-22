"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PasswordField } from "@/components/ui/PasswordField";
import { TextField } from "@/components/ui/TextField";
import { requestPasswordReset, resendOtp, resetPassword, verifyOtp } from "@/lib/auth/api";
import type { Role } from "@/lib/auth/role";
import { loginPath } from "@/lib/auth/routes";
import { maskEmail } from "@/lib/format";
import { isStrongPassword, isValidEmail, OTP_LENGTH } from "@/lib/validation";
import { CardBand, HeroIcon } from "./AuthShell";
import { emptyOtp, OtpInput, otpToString } from "./OtpInput";
import { ResendTimer } from "./ResendTimer";
import { StepIndicator } from "./StepIndicator";

/** The four screens of the flow: 1 email, 2 code, 3 new password, then "done". */
type Step = 1 | 2 | 3 | "done";

/**
 * Forgot / reset password (PRD S-06, M-08). One screen at a time:
 *
 *  1. Email         -> "Send code"
 *  2. Enter code    -> 6-digit code sent to the email (valid 10 minutes)
 *  3. New password  -> strong password + confirm
 *  done. "Password updated" -> back to login
 *
 * Privacy rule: the wording on step 2 is always "If an account exists for ...",
 * and `requestPasswordReset` always answers the same. Nobody can use this
 * form to find out which emails are registered.
 *
 * People who signed up with Google have no password; the email they receive
 * tells them to use "Continue with Google" instead.
 */
export function ForgotPasswordFlow({
  role,
  defaultEmail,
  defaultCode,
  defaultNewPassword,
}: {
  role: Role;
  /** Prefilled values (demo only). Leave out in production. */
  defaultEmail?: string;
  defaultCode?: string;
  defaultNewPassword?: string;
}) {
  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [digits, setDigits] = useState<string[]>(
    defaultCode ? Array.from({ length: OTP_LENGTH }, (_, i) => defaultCode.charAt(i)) : emptyOtp(),
  );
  const [password, setPassword] = useState(defaultNewPassword ?? "");
  const [confirmPassword, setConfirmPassword] = useState(defaultNewPassword ?? "");

  const [emailError, setEmailError] = useState<string>();
  const [codeError, setCodeError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [passwordError, setPasswordError] = useState<string>();
  const [confirmError, setConfirmError] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // Move keyboard focus to the new screen's title whenever the step changes,
  // so screen-reader users hear where they are. The first render is skipped.
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    titleRef.current?.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  /** Step 1: ask the server to email a code. Moves on even if the email has no account (privacy). */
  async function handleEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidEmail(email)) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setEmailError(undefined);
    setFailed(false);
    setBusy(true);
    try {
      await requestPasswordReset(email.trim());
      setStep(2);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  /** Step 2: check the 6-digit code. */
  async function handleCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = otpToString(digits);
    if (code.length < OTP_LENGTH) {
      setCodeError(`Enter all ${OTP_LENGTH} digits.`);
      return;
    }
    setBusy(true);
    try {
      const result = await verifyOtp({ kind: "reset", code });
      if (result.status === "ok") {
        setStep(3);
      } else if (result.status === "locked") {
        setLocked(true);
        setCodeError(null);
      } else {
        const left = result.attemptsLeft;
        setCodeError(`Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`);
      }
    } catch {
      setCodeError("Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  /** Step 3: save the new password. */
  async function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const weak = !isStrongPassword(password);
    const mismatch = confirmPassword === "" || confirmPassword !== password;
    setPasswordError(weak ? "Password doesn't meet the requirements above." : undefined);
    setConfirmError(mismatch ? "Passwords don't match." : undefined);
    if (weak || mismatch) return;

    setFailed(false);
    setBusy(true);
    try {
      await resetPassword(password);
      setStep("done");
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  // ---- Screen 4: finished ----
  if (step === "done") {
    return (
      <div className="text-center">
        <div className="w-16 h-16 rounded-full bg-status-success/10 flex items-center justify-center mx-auto mb-4">
          <Icon name="task_alt" size={32} filled className="text-status-success" />
        </div>
        <h1 ref={titleRef} tabIndex={-1} className="text-headline-md text-text-heading mb-1.5 outline-none">
          Password updated
        </h1>
        <p className="text-body-md text-text-caption mb-6">You can now log in with your new password.</p>
        <Link
          href={loginPath(role)}
          className="w-full h-12 sm:h-[42px] rounded-xl sm:rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-md sm:shadow-sm transition"
        >
          <span>Back to login</span>
          <Icon name="arrow_forward" size={18} />
        </Link>
      </div>
    );
  }

  return (
    <>
      <StepIndicator flow="reset" current={step} label="Reset password progress" />

      {failed && <Alert title="Something went wrong">Please try again.</Alert>}

      {/* ---- Step 1: email ---- */}
      {step === 1 && (
        <div>
          <HeroIcon>
            <Icon name="lock_reset" size={30} className="text-primary-container" />
          </HeroIcon>
          <StepTitle ref={titleRef} title="Forgot password">
            Enter the email you signed up with. We&apos;ll send you a 6-digit code.
          </StepTitle>
          <form onSubmit={handleEmail} noValidate className="space-y-4">
            <TextField
              label="Email"
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              placeholder={role === "mentor" ? "name@example.com" : "founder@startup.com"}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={emailError}
            />
            <PrimaryButton loading={busy}>Send code</PrimaryButton>
          </form>
          <p className="text-body-sm text-text-caption text-center mt-4">
            Signed up with Google? You don&apos;t have a password — use{" "}
            <Link href={loginPath(role)} className="text-label-md text-primary-container hover:underline">
              Continue with Google
            </Link>
            .
          </p>
        </div>
      )}

      {/* ---- Step 2: code ---- */}
      {step === 2 && (
        <div>
          <HeroIcon>
            <Icon name="mark_email_unread" size={30} filled className="text-primary-container" />
          </HeroIcon>
          <StepTitle ref={titleRef} title="Enter code">
            If an account exists for <span className="font-semibold text-text-heading">{maskEmail(email)}</span>,
            we&apos;ve sent a 6-digit code.
          </StepTitle>

          {locked && (
            <Alert title="Too many incorrect codes" className="mb-5">
              Please try again in 15 minutes.
            </Alert>
          )}

          <form onSubmit={handleCode} noValidate>
            <OtpInput
              value={digits}
              onChange={(next) => {
                setDigits(next);
                setCodeError(null);
              }}
              invalid={codeError !== null}
              disabled={locked}
              legend="Enter the 6-digit code"
            />
            {codeError && (
              <p role="alert" className="text-body-sm text-status-error text-center mt-3">
                {codeError}
              </p>
            )}
            <PrimaryButton loading={busy} disabled={locked} className="mt-6">
              Verify code
            </PrimaryButton>
          </form>

          <div className="mt-5 flex items-center justify-between text-body-sm">
            <ResendTimer disabled={locked} onResend={() => resendOtp("reset")} />
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-label-md text-secondary hover:text-primary hover:underline ml-auto"
            >
              Change email
            </button>
          </div>
          <p className="text-body-sm text-text-caption text-center mt-3">Code expires in 10 minutes.</p>
        </div>
      )}

      {/* ---- Step 3: new password ---- */}
      {step === 3 && (
        <div>
          <HeroIcon>
            <Icon name="key" size={30} className="text-primary-container" />
          </HeroIcon>
          <StepTitle ref={titleRef} title="Set new password">
            Choose a new password for your account.
          </StepTitle>
          <form onSubmit={handlePassword} noValidate className="space-y-4">
            <PasswordField
              label="New password"
              name="password"
              autoComplete="new-password"
              showStrength
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={passwordError}
            />
            <PasswordField
              label="Confirm new password"
              name="confirmPassword"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              error={confirmError}
            />
            <PrimaryButton loading={busy} className="mt-2">
              Update password
            </PrimaryButton>
          </form>
        </div>
      )}

      <CardBand>
        <Link
          href={loginPath(role)}
          className="text-label-md text-primary-container hover:text-primary hover:underline inline-flex items-center gap-1"
        >
          <Icon name="arrow_back" size={16} />
          Back to login
        </Link>
      </CardBand>
    </>
  );
}

/**
 * Title block of one step. It takes a `ref` so the flow can move focus here when
 * the step changes (React 19 passes `ref` as a normal prop).
 */
function StepTitle({
  title,
  children,
  ref,
}: {
  title: string;
  children: React.ReactNode;
  ref: React.Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="text-center mb-6">
      <h1 ref={ref} tabIndex={-1} className="text-headline-md text-text-heading mb-1.5 outline-none">
        {title}
      </h1>
      <p className="text-body-md text-text-caption">{children}</p>
    </div>
  );
}
