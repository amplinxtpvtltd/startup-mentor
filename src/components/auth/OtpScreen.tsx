"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, type FormEvent } from "react";
import { finishButton } from "@/components/motion/buttonTick";
import { liftLoginCard, removeCrane } from "@/components/motion/crane";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { resendOtp, verifyOtp } from "@/lib/auth/api";
import type { Role } from "@/lib/auth/role";
import {
  afterSignupPath,
  completeSignupPath,
  dashboardPath,
  loginPath,
  signupPath,
  verifyPhonePath,
  type SignupFlow,
} from "@/lib/auth/routes";
import { OTP_LENGTH } from "@/lib/validation";
import { CardBand, HeroIcon, ScreenTitle } from "./AuthShell";
import { emptyOtp, OtpInput, otpToString } from "./OtpInput";
import { ResendTimer } from "./ResendTimer";
import { StepIndicator, type StepFlow } from "./StepIndicator";

/** The three code screens that share this component. (Forgot password has its own flow.) */
export type OtpScreenKind = "email" | "phone" | "login";

/** What differs between the three screens: words, icon, step marker, and where to go. */
interface ScreenConfig {
  icon: string;
  title: string;
  /** Text before the masked email / phone. */
  intro: string;
  buttonLabel: string;
  changeLabel: string;
  footerNote: string;
}

const SCREENS: Record<OtpScreenKind, ScreenConfig> = {
  email: {
    icon: "mark_email_unread",
    title: "Verify your email",
    intro: "We sent a 6-digit code to ",
    buttonLabel: "Verify",
    changeLabel: "Change email",
    footerNote: "Can't find it? Check your spam or promotions folder.",
  },
  phone: {
    icon: "phonelink_lock",
    title: "Verify your phone number",
    intro: "We sent a 6-digit code by SMS to ",
    buttonLabel: "Verify & continue",
    changeLabel: "Change number",
    footerNote: "Didn't get the SMS? Check the number, then tap Resend code.",
  },
  login: {
    icon: "shield_person",
    title: "Confirm it's you",
    intro: "This login looks unusual (new device or several failed attempts). Enter the 6-digit code sent to ",
    buttonLabel: "Verify & continue",
    changeLabel: "Use a different account",
    footerNote: "Can't find it? Check your spam or promotions folder.",
  },
};

/**
 * One-time code screen for email (S-03 / M-04), phone (S-03a / M-05) and the
 * risk-based login check (S-05 / M-07).
 *
 * What the person sees:
 *  - Six boxes, a Verify button, a 30 second Resend countdown.
 *  - Wrong code: red shaking boxes and "Incorrect code. N attempts left."
 *  - After 5 wrong codes: a red "Too many incorrect codes" box and everything is disabled for 15 minutes.
 *
 * The browser never knows the right code: `verifyOtp` asks the server.
 * The attempt count and the 15 minute lock are kept by the server too.
 *
 * `maskedTarget` is the already-hidden email or phone ("p***@company.com").
 * `flow` (phone screen only) says whether the person came from Google signup.
 */
export function OtpScreen({
  kind,
  role,
  maskedTarget,
  flow = "email",
  phoneStep = true,
}: {
  kind: OtpScreenKind;
  role: Role;
  maskedTarget: string;
  flow?: SignupFlow;
  /** False while phone codes are switched off: the step marker then leaves the phone step out. */
  phoneStep?: boolean;
}) {
  const router = useRouter();
  const screen = SCREENS[kind];

  const [digits, setDigits] = useState<string[]>(emptyOtp());
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [busy, setBusy] = useState(false);
  useLayoutEffect(() => removeCrane, []); // the crane leaves together with this page

  /** Where to go after the code is accepted. */
  const nextPath =
    kind === "email"
      ? verifyPhonePath(role, "email")
      : kind === "phone"
        ? afterSignupPath(role)
        : dashboardPath(role);

  /** Where the "Change ..." link goes. */
  const changePath =
    kind === "login" ? loginPath(role) : kind === "phone" && flow === "google" ? completeSignupPath(role) : signupPath(role);

  /** Which step marker to draw (none for the login code). */
  const stepFlow: StepFlow | null = kind === "login" ? null : kind === "phone" ? flow : phoneStep ? "email" : "emailNoPhone";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = otpToString(digits);
    if (code.length < OTP_LENGTH) {
      setError(`Enter all ${OTP_LENGTH} digits.`);
      return;
    }

    setBusy(true);
    try {
      const result = await verifyOtp({ kind, code });
      if (result.status === "ok") {
        router.prefetch(result.next || nextPath, { kind: "full" }); // loads while the animation plays, so nobody waits for it
        // The login code opens the dashboard: the crane lifts the card. The other codes only show the tick.
        await (kind === "login" ? liftLoginCard() : finishButton());
        router.push(result.next || nextPath);
        return; // keep the button busy while the next page loads
      }
      if (result.status === "locked") {
        setLocked(true);
        setError(null);
      } else if (result.status === "expired") {
        setError("This code has expired. Send a new code.");
      } else {
        const left = result.attemptsLeft;
        setError(`Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  return (
    <>
      {stepFlow && (
        <StepIndicator flow={stepFlow} current={kind === "email" ? 2 : "last"} label="Signup progress" />
      )}

      <HeroIcon>
        <Icon name={screen.icon} size={30} filled className="text-primary-container" />
      </HeroIcon>
      <ScreenTitle title={screen.title}>
        {screen.intro}
        <span className="font-semibold text-text-heading whitespace-nowrap">{maskedTarget}</span>
      </ScreenTitle>

      {locked && (
        <Alert title="Too many incorrect codes" className="mb-5">
          Please try again in 15 minutes.
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <OtpInput
          value={digits}
          onChange={(next) => {
            setDigits(next);
            setError(null); // typing clears the old error
          }}
          invalid={error !== null}
          disabled={locked}
        />
        {error && (
          <p role="alert" className="text-body-sm text-status-error text-center mt-3">
            {error}
          </p>
        )}

        {/* Login code only: skip this check on the same device for 30 days (PRD S-05). */}
        {kind === "login" && (
          <label className="flex items-center gap-2.5 mt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={(event) => setRememberDevice(event.target.checked)}
              className="w-4 h-4 rounded cursor-pointer accent-primary-container"
            />
            <span className="text-body-sm text-on-surface select-none">Remember this device for 30 days</span>
          </label>
        )}

        <PrimaryButton loading={busy} disabled={locked} className="mt-6">
          {screen.buttonLabel}
        </PrimaryButton>
      </form>

      <div className="mt-5 flex items-center justify-between text-body-sm">
        <ResendTimer disabled={locked} onResend={() => resendOtp(kind)} />
        <Link href={changePath} className="text-label-md text-secondary hover:text-primary hover:underline ml-auto">
          {screen.changeLabel}
        </Link>
      </div>
      <p className="text-body-sm text-text-caption text-center mt-3">Code expires in 10 minutes.</p>

      <CardBand>
        <p className="text-body-sm text-text-caption">{screen.footerNote}</p>
      </CardBand>
    </>
  );
}
