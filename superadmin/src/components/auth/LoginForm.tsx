"use client";

/**
 * Login form, step 1 of 2 (SA-07; prototype `code/superadmin/login.html`, Screens 1, 1a, 1b).
 *
 * States (all decided by the server's answer, never by this browser):
 *  - normal  no alert anywhere.
 *  - wrong   red alert "Email or password is not correct." at the top, both fields red,
 *            still editable. Typing again clears it.
 *  - locked  red alert "Too many failed attempts. Try again in 5 minutes.", fields, eye button
 *            and Log in disabled; "Forgot password?" stays active. Unlocks by itself when the
 *            server's wait is over (the server still refuses an early try).
 *  - error   the backend failed: generic "Something went wrong. Please try again."
 * On success the server action redirects to the code screen, so nothing is shown here.
 */
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { signInAction } from "@/app/(auth)/login/actions";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { TextField } from "@/components/ui/TextField";
import { GENERIC_ERROR } from "@/lib/backend";
import { authRoutes } from "@/lib/routes";
import { isValidEmail } from "@/lib/validation";
import { AuthHeading, AuthTextLink } from "./AuthShell";

/** Text for the lock alert: "5 minutes", "1 minute" (rounded up, at least 1). */
function lockMessage(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many failed attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

export function LoginForm({ next }: { next: string | null }) {
  // Form values. The password lives only in memory: never in the address, storage or logs.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Messages under each field (empty / bad email, empty password).
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  // The red alert at the top of the card, and whether both fields are marked wrong.
  const [alert, setAlert] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  // Lock from the server: how long to wait. Null = not locked.
  const [lockSeconds, setLockSeconds] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const locked = lockSeconds !== null;

  // When locked, unlock the form by itself after the server's wait (prototype behaviour).
  useEffect(() => {
    if (lockSeconds === null) return;
    const timer = setTimeout(() => {
      setLockSeconds(null);
      setAlert(null);
    }, lockSeconds * 1000);
    return () => clearTimeout(timer); // a closed page never keeps a timer running
  }, [lockSeconds]);

  /** Typing again clears the "not correct" state (but never the lock). */
  function clearWrong() {
    if (locked) return;
    setWrong(false);
    setAlert(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || pending) return; // locked: ignore the Enter key too

    // Quick browser check for feedback only; the server repeats it.
    const errors: { email?: string; password?: string } = {};
    if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
    if (password.length === 0) errors.password = "Enter your password.";
    setFieldErrors(errors);
    setWrong(false);
    setAlert(null);
    if (errors.email || errors.password) return;

    startTransition(async () => {
      try {
        // On success this call redirects to the code screen and does not return.
        const result = await signInAction({ email, password, next });
        if (result.kind === "wrong") {
          // Neutral message: never says whether the email or the password was wrong.
          setWrong(true);
          setAlert("Email or password is not correct.");
        } else if (result.kind === "locked") {
          setLockSeconds(result.retryAfterSeconds);
          setAlert(lockMessage(result.retryAfterSeconds));
        } else if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        } else {
          setAlert(result.message);
        }
      } catch {
        // Network failure while calling the server.
        setAlert(GENERIC_ERROR);
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Alert box: only for the wrong / locked / error states (the normal screen has none). */}
      {alert && (
        <Alert tone="error" className="">
          {alert}
        </Alert>
      )}

      <AuthHeading id="login-heading" title="Super Admin login">
        Sign in with your AmpliNxt team account.
      </AuthHeading>

      {/* noValidate: the form shows its own messages (same wording as the server). */}
      <form className="flex flex-col gap-4" noValidate onSubmit={handleSubmit}>
        {/* Email. autocomplete="username" lets password managers fill it. Max 254 (server checks too). */}
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          required
          maxLength={254}
          value={email}
          disabled={locked}
          error={fieldErrors.email}
          // Red border when the server said "not correct" (the alert above carries the words).
          aria-invalid={wrong || fieldErrors.email ? true : undefined}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldErrors((current) => ({ ...current, email: undefined }));
            clearWrong();
          }}
        />

        {/* Password with show / hide. "Forgot password?" stays active even when locked (Screen 1a). */}
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          disabled={locked}
          error={fieldErrors.password}
          aria-invalid={wrong || fieldErrors.password ? true : undefined}
          onChange={(event) => {
            setPassword(event.target.value);
            setFieldErrors((current) => ({ ...current, password: undefined }));
            clearWrong();
          }}
          belowInput={
            <div className="flex justify-end">
              <AuthTextLink href={authRoutes.forgotPassword}>
                Forgot password?
              </AuthTextLink>
            </div>
          }
        />

        {/* Main button: spinner while the server answers (also blocks double submits); disabled when locked. */}
        <PrimaryButton icon={null} loading={pending} disabled={locked}>
          Log in
        </PrimaryButton>
      </form>

      <p className="text-body-sm text-text-caption text-center">Access is by invitation from a Super Admin.</p>
    </div>
  );
}
