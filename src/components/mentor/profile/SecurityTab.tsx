"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { forgotPasswordPath } from "@/lib/auth/routes";
import { passwordScore } from "@/lib/mentor/profile";
import { changePassword } from "@/lib/mentor/security.actions";

/** One strength level per number of password rules met. */
const LEVELS = [
  { label: "", bar: "bg-surface-container-high", text: "text-text-caption" },
  { label: "Weak", bar: "bg-status-error", text: "text-status-error" },
  { label: "Fair", bar: "bg-status-warning", text: "text-status-warning" },
  { label: "Good", bar: "bg-secondary", text: "text-secondary" },
  { label: "Strong", bar: "bg-status-success", text: "text-status-success" },
];

/** The Google "G" logo (fixed drawing, no user data). */
function GoogleLogo() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
    </svg>
  );
}

/** A password box with a show / hide button. */
function PasswordBox({ id, label, value, onChange, autoComplete, describedBy, invalid, error, children }: { id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; describedBy: string; invalid: boolean; error?: string; children?: React.ReactNode }) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-label-md text-on-surface mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input id={id} type={shown ? "text" : "password"} className="mfield pr-12!" maxLength={128} autoComplete={autoComplete} aria-describedby={describedBy} aria-invalid={invalid ? true : undefined} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)} className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low">
          <Icon name={shown ? "visibility_off" : "visibility"} size={20} />
        </button>
      </div>
      {children}
      {error && (
        <p id={`e-${id}`} className="mt-1 text-body-sm text-status-error">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * "Login & security" tab (Mentor PRD M-26, screen 26c): how the mentor signs in, and, for an email-and-password
 * account, a form to change the password (same rules as signup). A Google account has no password here.
 * `google` is true when the server says the mentor signs in with Google (profile contact `signInMethod`).
 */
export function SecurityTab({ email, google }: { email: string; google: boolean }) {
  const { showToast } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: boolean }>({});
  const [saving, setSaving] = useState(false);
  const score = next ? Math.max(1, passwordScore(next)) : 0;
  const level = LEVELS[score] ?? LEVELS[0]!;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!current) found.current = "Enter your current password.";
    if (!next) found.next = "Enter a new password.";
    else if (passwordScore(next) < 4) found.next = "Use at least 8 characters with 1 uppercase letter, 1 number and 1 symbol.";
    else if (next === current) found.next = "Choose a password different from your current one.";
    if (next && confirm !== next) found.confirm = true;
    setErrors(found);
    const first = found.current ? "pw-current" : found.next ? "pw-new" : found.confirm ? "pw-confirm" : null;
    if (first) return document.getElementById(first)?.focus();
    // The server checks the current password. A refused or failed request shows under the current-password box.
    let problem: string | null;
    setSaving(true);
    try {
      problem = await changePassword(current, next);
    } catch {
      problem = "We couldn't update your password. Please try again.";
    } finally {
      setSaving(false);
    }
    if (problem) {
      setErrors({ current: problem });
      return document.getElementById("pw-current")?.focus();
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    showToast("Password updated. Use it the next time you log in.");
  }

  return (
    <section id="p-security" role="tabpanel" aria-labelledby="t-security">
      <div className="max-w-2xl flex flex-col gap-5">
        {/* Sign-in method: Google, or email + password (PRD §2 decision 2) */}
        <section className="bg-surface-card rounded-xl shadow-sm p-4 sm:p-6">
          <h2 className="text-headline-sm text-text-heading mb-4">Sign-in method</h2>
          <div className="px-4 py-3 rounded-lg bg-surface-container-low flex items-center gap-3">
            <span className="w-10 h-10 rounded-lg bg-surface-card shadow-sm flex items-center justify-center shrink-0">{google ? <GoogleLogo /> : <Icon name="mail" size={22} className="text-primary-container" />}</span>
            <div className="min-w-0">
              <p className="text-label-md text-text-heading truncate">{google ? `Google · ${email}` : `Email and password · ${email}`}</p>
              <p className="text-body-sm text-text-caption">{google ? "You sign in with your Google account." : "You sign in with your email and a password."}</p>
            </div>
          </div>
        </section>

        {google ? (
          <section className="bg-surface-card rounded-xl shadow-sm p-4 sm:p-6 flex items-start gap-3">
            <Icon name="lock" size={22} className="text-secondary shrink-0" />
            <div>
              <h2 className="text-title text-text-heading">Password is managed by Google</h2>
              <p className="text-body-md text-text-caption mt-1">You sign in with your Google account, so there is no AECO password to change. To change your password, update it in your Google account.</p>
            </div>
          </section>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="bg-surface-card rounded-xl shadow-sm p-4 sm:p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-headline-sm text-text-heading">Change password</h2>
              <p className="text-body-sm text-text-caption mt-1">Min 8 characters, with 1 uppercase letter, 1 number and 1 symbol.</p>
            </div>
            <PasswordBox id="pw-current" label="Current password" value={current} onChange={(v) => { setCurrent(v); setErrors((c) => ({ ...c, current: undefined })); }} autoComplete="current-password" describedBy="e-pw-current" invalid={!!errors.current} error={errors.current}>
                {/* The reset page lives in the auth screens. */}
                <Link href={forgotPasswordPath("mentor")} className="inline-block mt-1.5 text-body-sm text-primary-container font-semibold hover:underline">
                  Forgot password?
                </Link>
            </PasswordBox>
            <PasswordBox id="pw-new" label="New password" value={next} onChange={(v) => { setNext(v); setErrors((c) => ({ ...c, next: undefined })); }} autoComplete="new-password" describedBy="pw-strength e-pw-new" invalid={!!errors.next} error={errors.next}>
              <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={`h-1.5 rounded-full ${i < score ? level.bar : "bg-surface-container-high"}`} />
                ))}
              </div>
              <p id="pw-strength" className={`mt-1 text-body-sm ${level.text}`} aria-live="polite">
                {next ? `Password strength: ${level.label}` : ""}
              </p>
            </PasswordBox>
            <PasswordBox id="pw-confirm" label="Confirm new password" value={confirm} onChange={(v) => { setConfirm(v); setErrors((c) => ({ ...c, confirm: undefined })); }} autoComplete="new-password" describedBy="e-pw-confirm" invalid={!!errors.confirm} error={errors.confirm ? "Passwords don't match." : undefined} />
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="w-full sm:w-auto h-11 sm:h-10 px-5 rounded-lg bg-primary-container text-on-primary text-label-md shadow-sm hover:bg-primary-hover disabled:opacity-60 inline-flex items-center justify-center gap-1.5">
                <Icon name="lock_reset" size={18} />
                Update password
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
