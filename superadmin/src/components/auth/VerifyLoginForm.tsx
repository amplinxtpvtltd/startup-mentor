"use client";

/**
 * Login code form, step 2 of 2 (SA-08; prototype `code/superadmin/login-otp.html`, Screens 2, 2a).
 *
 * The 6-digit code is EMAILED (product owner, 24 Dec 2026), so the copy says "we sent to
 * m***@…" instead of the prototype's "authenticator app", and a "Resend code" countdown is
 * added (the server allows a resend after 30 seconds).
 *
 * States (all decided by the server's answer):
 *  - normal   six boxes, Verify, Back to login; no error.
 *  - wrong    red boxes + "That code is not correct. Try again." under them; boxes stay
 *             editable and Verify stays active (no alert at the top, Screen 2a).
 *  - expired  "This code has expired. Send a new code." (boxes cleared).
 *  - locked   "Too many failed attempts…": boxes, Verify and Resend disabled; Back to login stays.
 *  - error    generic message (backend failed).
 * On success the server action opens the next page, so nothing is shown here.
 */
import { useState, useTransition, type FormEvent } from "react";
import { resendCodeAction, verifyCodeAction } from "@/app/(auth)/login/verify/actions";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { GENERIC_ERROR } from "@/lib/backend";
import { OTP_LENGTH } from "@/lib/validation";
import { AuthHeading, AuthTextLink } from "./AuthShell";
import { emptyOtp, OtpInput, otpToString } from "./OtpInput";
import { ResendTimer } from "./ResendTimer";

/** "Try again in 5 minutes." (rounded up, at least 1 minute). */
function lockMessage(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many failed attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

export function VerifyLoginForm({
  maskedEmail,
  next,
  loginHref,
}: {
  /** Masked by the server, e.g. "m***@example.com". */
  maskedEmail: string;
  /** Safe "send me back to…" address, kept through the login. */
  next: string | null;
  /** "Back to login" address (keeps `next`). */
  loginHref: string;
}) {
  // One entry per box ("" when empty).
  const [code, setCode] = useState<string[]>(emptyOtp);
  // The red line under the boxes, and whether the boxes are marked wrong.
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  // Locked by the server: the form stays disabled; the person goes back to login after the wait.
  const [locked, setLocked] = useState(false);
  // Green note after a new code was sent.
  const [resent, setResent] = useState(false);
  // "Remember this device for 30 days": on by default; untick on a shared computer.
  const [remember, setRemember] = useState(true);
  const [pending, startTransition] = useTransition();

  /** Typing again clears the error (prototype: "otp-change" clears it). */
  function handleChange(nextCode: string[]) {
    setCode(nextCode);
    if (!locked) {
      setError(null);
      setInvalid(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || pending) return;
    setResent(false);

    // All six boxes must be filled (browser feedback; the server checks again).
    const value = otpToString(code);
    if (value.length < OTP_LENGTH) {
      setError("Enter all 6 digits.");
      setInvalid(true);
      return;
    }

    startTransition(async () => {
      try {
        // On success this call redirects and does not return.
        const result = await verifyCodeAction({ code: value, next, remember });
        if (result.kind === "wrong") {
          setError("That code is not correct. Try again.");
          setInvalid(true);
        } else if (result.kind === "expired") {
          setCode(emptyOtp());
          setInvalid(false);
          setError("This code has expired. Send a new code.");
        } else if (result.kind === "locked") {
          setLocked(true);
          setInvalid(false);
          setError(lockMessage(result.retryAfterSeconds));
        } else {
          setInvalid(false);
          setError(result.message);
        }
      } catch {
        // Network failure while calling the server.
        setInvalid(false);
        setError(GENERIC_ERROR);
      }
    });
  }

  /** "Resend code": asks the server for a new code; on success the boxes are cleared. */
  async function handleResend() {
    setResent(false);
    try {
      const result = await resendCodeAction({ next });
      if (result.ok) {
        setCode(emptyOtp());
        setError(null);
        setInvalid(false);
        setResent(true);
      } else {
        setError(result.message);
      }
    } catch {
      setError(GENERIC_ERROR);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <AuthHeading id="otp-heading" title="Two-step login">
        Enter the 6-digit code we sent to <span className="text-label-md text-text-heading">{maskedEmail}</span>.
      </AuthHeading>

      {/* Polite note after a resend (not an error). */}
      {resent && (
        <Alert tone="success" className="">
          We sent a new code. It works for 10 minutes.
        </Alert>
      )}

      <form className="flex flex-col gap-6" noValidate onSubmit={handleSubmit}>
        <div className="flex flex-col gap-2">
          {/* Six code boxes: typing, backspace, arrows, paste and phone autofill. */}
          <OtpInput value={code} onChange={handleChange} invalid={invalid} disabled={locked || pending} />
          {/* The error line under the boxes (Screen 2a). role="alert" reads it out at once. */}
          {error && (
            <p role="alert" className="flex items-center gap-1.5 text-body-sm text-status-error">
              <Icon name="error" size={18} />
              <span>{error}</span>
            </p>
          )}
        </div>

        {/* Skips the code on this browser for 30 days. The password is still asked every time. */}
        <label className="flex items-start gap-2.5 text-body-sm cursor-pointer">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} disabled={locked || pending} className="mt-0.5 size-4 accent-primary" />
          <span>Remember this device for 30 days. Do not tick this on a shared computer.</span>
        </label>

        {/* Verify: spinner while the server answers; disabled when locked. */}
        <PrimaryButton icon={null} loading={pending} disabled={locked}>
          Verify
        </PrimaryButton>
      </form>

      {/* Resend countdown (hidden once the account is locked), then "Back to login". */}
      <div className="flex flex-col items-center gap-2">
        <ResendTimer onResend={handleResend} disabled={locked} />
        <AuthTextLink href={loginHref}>Back to login</AuthTextLink>
      </div>
    </div>
  );
}
