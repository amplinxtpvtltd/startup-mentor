"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { finishButton } from "@/components/motion/buttonTick";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { BrandMark } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { PasswordField } from "@/components/ui/PasswordField";
import { loginPath, LEGAL_PATHS, verifyEmailPath } from "@/lib/auth/routes";
import { acceptInvitation, acceptInvitationWithGoogle } from "@/lib/auth/api";
import { passwordScore } from "@/lib/validation";

/** The three things a mentor does (decoration of the blue panel). */
const BENEFITS = [
  { icon: "fact_check", text: "Review startup requests" },
  { icon: "groups", text: "Run mentoring sessions" },
  { icon: "rate_review", text: "Guide startups with feedback" },
];

/**
 * "Accept invitation" (Mentor PRD M-06): a mentor opens the link AmpliNxt e-mailed and either continues with
 * Google or sets a password. The invited e-mail comes from the invitation token on the server and cannot be changed.
 * Passwords: at least 8 characters with 1 uppercase letter, 1 number and 1 symbol (same rules as signup).
 * Next is the e-mail code check.
 */
export function AcceptInviteForm({
  email,
  token,
  googleReady,
  wrongGoogleAccount,
}: {
  email: string;
  token?: string;
  /** Google login is switched on in Supabase; otherwise its button is left out. */
  googleReady: boolean;
  /** The mentor just chose a Google account with another email (the server compared them). */
  wrongGoogleAccount: boolean;
}) {
  const router = useRouter();
  // Both password boxes start empty: the mentor types their own password.
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({ password: false, confirm: false });
  const [busy, setBusy] = useState(false);
  // Why the last try did not work ("" = no problem to show).
  const [problem, setProblem] = useState("");

  /** "Continue with Google": opens Google's page. The server compares the email when the mentor comes back. */
  async function handleGoogle() {
    setBusy(true);
    setProblem("");
    try {
      const { next } = await acceptInvitationWithGoogle({ token });
      window.location.assign(next);
    } catch {
      setProblem("Google sign-in could not start. Try again, or set a password.");
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = { password: passwordScore(password) < 4, confirm: confirm === "" || confirm !== password };
    setErrors(found);
    if (found.password || found.confirm) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      const result = await acceptInvitation({ token, password });
      if (result.status === "ok") {
        await finishButton();
        router.push(verifyEmailPath("mentor")); // next: the emailed code
        return;
      }
      setProblem(result.status === "email_taken" ? "This email already has an account. Log in instead." : "This invitation is no longer valid. Ask AmpliNxt for a new one.");
    } catch {
      setProblem("Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div className="flex-1 flex flex-col" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
      {/* pb-36 on phones leaves room for the pinned Accept bar, so the last field is never hidden behind it */}
      <main className="flex-1 flex justify-center items-start md:items-center px-4 sm:px-6 pt-6 pb-36 md:py-10">
        <div className="w-full max-w-[480px] md:max-w-[920px] flex flex-col items-center">
          {/* Brand header (same as the mentor login) */}
          <header className="flex items-center gap-3 mb-6 md:mb-8 select-none">
            <BrandMark size={44} />
            <div>
              <span className="flex items-center gap-2">
                <span className="text-headline-sm text-text-heading tracking-tight leading-tight">AECO Collective</span>
                <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-label-sm uppercase tracking-wider">Mentor</span>
              </span>
              <span className="text-label-sm uppercase tracking-widest text-secondary block">AmpliNxt ConTech Foundry</span>
            </div>
          </header>

          {/* Card: stacked on phones; two columns (invite panel | form) from tablet up */}
          <section className="w-full md:bg-surface-card md:rounded-xl md:shadow-lg md:shadow-primary/5 md:overflow-hidden md:grid md:grid-cols-12">
            {/* Invite panel (blue): what the mentor is invited to do. The decorative circles are hidden from screen readers. */}
            <div className="md:col-span-5 relative overflow-hidden rounded-xl md:rounded-none bg-linear-to-br from-primary-container to-secondary text-on-primary p-5 md:p-10 shadow-md md:shadow-none">
              <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/10 pointer-events-none" aria-hidden="true" />
              <div className="absolute -bottom-12 -left-12 w-40 h-40 rounded-full bg-secondary-fixed/15 pointer-events-none" aria-hidden="true" />
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-label-sm uppercase tracking-wider">
                  <Icon name="verified" size={16} filled />
                  Mentor invitation
                </span>
                <h1 className="text-headline-md md:text-[28px]/9 md:tracking-[-0.015em] mt-3 md:mt-5">You&apos;re invited to mentor with AmpliNxt</h1>
                <ul className="mt-4 md:mt-8 flex flex-col gap-2.5 md:gap-4">
                  {BENEFITS.map((benefit) => (
                    <li key={benefit.text} className="flex items-center gap-3">
                      <span className="w-8 h-8 md:w-10 md:h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                        <span className="md:hidden"><Icon name={benefit.icon} size={18} /></span>
                        <span className="hidden md:inline"><Icon name={benefit.icon} size={20} /></span>
                      </span>
                      <span className="text-body-md md:text-[15px]">{benefit.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Form side */}
            <div className="md:col-span-7 mt-5 md:mt-0 md:p-10 flex flex-col justify-center">
              <div className="w-full md:max-w-[400px] mx-auto">
                {/* Invited email: read-only. It comes from the invitation token, never from the address. */}
                <div>
                  <span className="block text-label-md text-on-surface mb-1.5">Invitation for</span>
                  <div className="flex items-center gap-2.5 rounded-xl sm:rounded-lg bg-surface-container-low px-4 h-12 sm:h-[42px]">
                    <Icon name="lock" size={18} className="text-text-caption shrink-0" />
                    <span className="text-body-md text-text-heading font-medium truncate">{email}</span>
                  </div>
                  <p className="text-body-sm text-text-caption mt-1.5">This invitation is valid for 7 days. The email can&apos;t be changed.</p>
                </div>

                {/* Continue with Google: the server checks the Google e-mail equals the invited e-mail. */}
                {googleReady && (
                  <>
                    <GoogleButton className="mt-5" onClick={() => void handleGoogle()} disabled={busy}>
                      Continue with Google
                    </GoogleButton>
                    <p className="text-body-sm text-text-caption text-center mt-2">
                      Use the Google account for <span>{email}</span>
                    </p>
                  </>
                )}
                {/* Screen 6a: the Google account does not match the invitation; or the last try failed. */}
                {(problem || wrongGoogleAccount) && (
                  <div role="alert" className="mt-3 bg-error-container/50 rounded-xl sm:rounded-lg p-3.5 flex items-start gap-2.5">
                    <Icon name="error" size={20} filled className="text-status-error shrink-0 mt-0.5" />
                    <p className="text-body-sm text-status-error">{problem || `The Google account you chose doesn't match this invitation. Use ${email} or set a password.`}</p>
                  </div>
                )}

                {googleReady ? (
                <div className="relative my-6 flex items-center justify-center">
                  <div className="w-full h-px bg-border-subtle" />
                  <span className="absolute bg-surface md:bg-surface-card px-3 text-label-sm text-text-caption uppercase tracking-wider select-none">or set a password</span>
                </div>
                ) : (
                  <div className="mt-6" />
                )}

                {/* Set-password form (PRD M-06) */}
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <PasswordField
                    label="Password"
                    name="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrors((current) => ({ ...current, password: false }));
                    }}
                    showStrength
                    error={errors.password ? "Password doesn't meet the requirements above." : undefined}
                  />
                  <PasswordField
                    label="Confirm password"
                    name="confirmPassword"
                    autoComplete="new-password"
                    required
                    value={confirm}
                    onChange={(e) => {
                      setConfirm(e.target.value);
                      setErrors((current) => ({ ...current, confirm: false }));
                    }}
                    error={errors.confirm ? "Passwords don't match." : undefined}
                  />
                  {/* Accept + login link. Phones: pinned to the bottom of the screen. Larger: inline under the form. */}
                  <div className="cta-bar fixed md:static inset-x-0 bottom-0 z-20 bg-surface/95 md:bg-transparent backdrop-blur-md md:backdrop-blur-none px-4 sm:px-6 md:px-0 pt-3 md:pt-2 shadow-[0_-4px_16px_rgba(13,28,47,0.06)] md:shadow-none">
                    <div className="max-w-[480px] md:max-w-none mx-auto">
                      <button type="submit" disabled={busy} className="w-full h-12 sm:h-[42px] rounded-xl sm:rounded-lg bg-primary-container hover:bg-primary-hover active:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-md sm:shadow-sm transition-colors disabled:opacity-60">
                        <span>Accept invitation</span>
                        <Icon name="arrow_forward" size={18} />
                      </button>
                      <p className="text-body-sm text-text-caption text-center mt-3">
                        Already have an account?{" "}
                        <Link href={loginPath("mentor")} className="text-label-md text-primary-container hover:text-primary hover:underline ml-1">
                          Login
                        </Link>
                      </p>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Footer: same links as the mentor login (larger screens only: on phones the pinned Accept bar sits where the footer would be) */}
      <footer className="w-full py-4 hidden md:flex flex-wrap justify-center items-center gap-6 text-on-surface-variant text-label-sm">
        <Link href={LEGAL_PATHS.terms} prefetch={false} className="hover:text-on-surface transition-colors">
          Terms of Use
        </Link>
        <span className="text-outline-variant" aria-hidden="true">
          •
        </span>
        <Link href={LEGAL_PATHS.privacy} prefetch={false} className="hover:text-on-surface transition-colors">
          Privacy Policy
        </Link>
      </footer>
    </div>
  );
}
