"use client";

/**
 * "Choose a password" form shared by two screens opened from an emailed link:
 *  - reset   Set a new password (SA-09; prototype `reset-password.html`, Screens 3b, 3c)
 *  - invite  Accept invitation   (SA-10; prototype `accept-invite.html`, Screen 4)
 *
 * The page (server) has already checked the link; this form only collects the password.
 * Fields: (invite only) Email, locked; New password with the strength meter; Confirm.
 * The same rules run here (feedback) and again in the server action (the real check).
 *
 * After success:
 *  - reset:  the form is replaced by "Password updated" + "Go to login" (Screen 3c).
 *  - invite: the server action opens the login page (prototype behaviour), so nothing shows here.
 * No prefilled demo password (production).
 */
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { TextField } from "@/components/ui/TextField";
import { GENERIC_ERROR, type ActionResult } from "@/lib/backend";
import { authRoutes } from "@/lib/routes";
import { AuthHeading, AuthLinkButton, AuthStatus } from "./AuthShell";
import { checkNewPassword, hasErrors, type NewPasswordErrors } from "./newPassword";

/** Wording that differs between the two screens (copied from each prototype). */
const COPY = {
  reset: { confirmLabel: "Confirm new password", button: "Update password", empty: "Enter a new password." },
  invite: { confirmLabel: "Confirm password", button: "Set password", empty: "Enter a password." },
} as const;

export function SetPasswordForm({
  kind,
  token,
  action,
  headingId,
  title,
  intro,
  email,
}: {
  kind: "reset" | "invite";
  /** The one-time token from the link. Sent back to the server, which checks it again. */
  token: string;
  /** The page's server action. Returns an error, or ok (reset) / redirects (invite). */
  action: (input: { token: string; password: string; confirm: string }) => Promise<ActionResult<void>>;
  headingId: string;
  title: string;
  /** Line under the heading ("You were invited … as Reviewer."). */
  intro?: ReactNode;
  /** Invite only: the invited email, shown locked (it cannot be changed here). */
  email?: string;
}) {
  const copy = COPY[kind];
  // Passwords live only in memory: never in the address, storage or logs.
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<NewPasswordErrors>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setAlert(null);

    // Browser check (same rules and words as the server).
    const found = checkNewPassword(password, confirm, copy.empty);
    setErrors(found);
    if (hasErrors(found)) return;

    startTransition(async () => {
      try {
        const result = await action({ token, password, confirm });
        if (result.ok) {
          setDone(true);
        } else if (result.fieldErrors) {
          setErrors(result.fieldErrors);
        } else {
          setAlert(result.message);
        }
      } catch {
        // Network failure while calling the server.
        setAlert(GENERIC_ERROR);
      }
    });
  }

  // "Password updated" (Screen 3c): green check, one line, "Go to login".
  if (done) {
    return (
      <AuthStatus
        id={headingId}
        icon="check"
        tone="green"
        title="Password updated"
        actions={<AuthLinkButton href={authRoutes.login}>Go to login</AuthLinkButton>}
      >
        Log in with your new password.
      </AuthStatus>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {alert && (
        <Alert tone="error" className="">
          {alert}
        </Alert>
      )}

      <AuthHeading id={headingId} title={title}>
        {intro}
      </AuthHeading>

      <form className="flex flex-col gap-4" noValidate onSubmit={handleSubmit}>
        {/* Invite only: the email comes from the invitation and cannot be changed here. */}
        {email !== undefined && <TextField label="Email" type="email" value={email} disabled readOnly />}

        {/* New password with the strength meter and rules line (max 128, set by the field). */}
        <PasswordField
          label="New password"
          name="new-password"
          autoComplete="new-password"
          required
          showStrength
          value={password}
          error={errors.password}
          onChange={(event) => {
            setPassword(event.target.value);
            setErrors((current) => ({ ...current, password: undefined }));
          }}
        />

        <PasswordField
          label={copy.confirmLabel}
          name="confirm-password"
          autoComplete="new-password"
          required
          value={confirm}
          error={errors.confirm}
          onChange={(event) => {
            setConfirm(event.target.value);
            setErrors((current) => ({ ...current, confirm: undefined }));
          }}
        />

        {/* Main button: spinner while the server answers (also blocks double submits). */}
        <PrimaryButton icon={null} loading={pending} className="mt-2">
          {copy.button}
        </PrimaryButton>
      </form>
    </div>
  );
}
