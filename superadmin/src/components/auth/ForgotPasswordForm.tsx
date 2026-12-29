"use client";

/**
 * Forgot password (SA-09; prototype `code/superadmin/forgot-password.html`, Screens 3, 3a).
 *
 * States:
 *  - form   "Forgot password?", Email, "Send reset link", "Back to login".
 *  - sent   mail icon, "Check your email", "Back to login". Shown for ANY valid email once the
 *           server accepted the request, so the page never reveals whether an account exists.
 *  - error  generic message when the backend failed (nothing is pretended to be sent).
 * The prototype's "Demo: open the reset link" shortcut is not ported (demo only).
 */
import { useState, useTransition, type FormEvent } from "react";
import { requestResetAction } from "@/app/(auth)/forgot-password/actions";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { GENERIC_ERROR } from "@/lib/backend";
import { authRoutes } from "@/lib/routes";
import { isValidEmail } from "@/lib/validation";
import { AuthHeading, AuthLinkButton, AuthStatus, AuthTextLink } from "./AuthShell";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [alert, setAlert] = useState<string | null>(null);
  // The address the link was "sent" to; set only after the server accepted the request.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setAlert(null);

    // Browser check for feedback only; the server repeats it.
    if (!isValidEmail(email)) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setEmailError(undefined);

    startTransition(async () => {
      try {
        const result = await requestResetAction({ email });
        if (result.ok) setSentTo(result.data.email);
        else if (result.fieldErrors?.email) setEmailError(result.fieldErrors.email);
        else setAlert(result.message);
      } catch {
        // Network failure while calling the server.
        setAlert(GENERIC_ERROR);
      }
    });
  }

  // "Check your email" (Screen 3a). The typed email is rendered as text (React escapes it).
  if (sentTo) {
    return (
      <AuthStatus
        id="forgot-heading"
        icon="mail"
        title="Check your email"
        actions={
          <AuthLinkButton href={authRoutes.login} variant="outline">
            Back to login
          </AuthLinkButton>
        }
      >
        We sent a reset link to <span className="text-label-md text-text-heading">{sentTo}</span>. The link works for a short
        time and can be used once.
      </AuthStatus>
    );
  }

  // The form (Screen 3).
  return (
    <div className="flex flex-col gap-6">
      {alert && (
        <Alert tone="error" className="">
          {alert}
        </Alert>
      )}

      <AuthHeading id="forgot-heading" title="Forgot password?">
        Enter your team email. We will send you a link to reset your password.
      </AuthHeading>

      <form className="flex flex-col gap-6" noValidate onSubmit={handleSubmit}>
        {/* Email, at most 254 characters (the server checks again). */}
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          value={email}
          error={emailError}
          onChange={(event) => {
            setEmail(event.target.value);
            setEmailError(undefined);
          }}
        />
        <PrimaryButton icon={null} loading={pending}>
          Send reset link
        </PrimaryButton>
      </form>

      <AuthTextLink href={authRoutes.login}>Back to login</AuthTextLink>
    </div>
  );
}
