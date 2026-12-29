"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, type FormEvent } from "react";
import { finishButton } from "@/components/motion/buttonTick";
import { liftLoginCard, removeCrane } from "@/components/motion/crane";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PasswordField } from "@/components/ui/PasswordField";
import { TextField } from "@/components/ui/TextField";
import { continueWithGoogle, login } from "@/lib/auth/api";
import { ROLE_LABEL, type Role } from "@/lib/auth/role";
import { dashboardPath, forgotPasswordPath, signupPath, verifyLoginPath } from "@/lib/auth/routes";
import { isValidEmail } from "@/lib/validation";
import { CardBand, ScreenTitle } from "./AuthShell";
import { Divider } from "./Divider";
import { GoogleButton } from "./GoogleButton";
import { RoleSwitch } from "./RoleSwitch";

/** Words that change with the role. */
const COPY: Record<Role, { word: string; emailLabel: string; emailPlaceholder: string; newHere: string; register: string }> =
  {
    startup: {
      word: "startup", // in "Log in to your … account"
      emailLabel: "Work Email",
      emailPlaceholder: "founder@startup.com",
      newHere: "New here?",
      register: "Register your Startup",
    },
    mentor: {
      word: "mentor",
      emailLabel: "Email",
      emailPlaceholder: "name@company.com",
      newHere: "New mentor?",
      register: "Become a mentor",
    },
  };

/** What the message area under the title can show. */
type Notice =
  | { kind: "none" }
  | { kind: "invalid" } //                wrong email or password
  | { kind: "locked" } //                 too many failed attempts
  | { kind: "wrong_role"; actualRole: Role } // right password, other portal
  | { kind: "google_error" } //           Google sign-in failed
  | { kind: "temp_expired" } //           AmpliNxt's temporary password ran out
  | { kind: "server_error" }; //          network or server problem

/**
 * Login screen (PRD S-04 Startup, M-01 Mentor) with the Startup / Mentor switch.
 *
 * Flow after "Login":
 *  - normal login        -> dashboard
 *  - unusual login       -> login code screen first
 *  - wrong password      -> neutral message ("Incorrect email or password")
 *  - 5 failed attempts   -> locked banner, button disabled
 *  - right password, other role -> "This is a Mentor account. Switch to Mentor to continue"
 *
 * The browser only checks the fields are filled. Every real decision (password,
 * lock, role, "unusual login") is made by the server inside `api.login`.
 */
export function LoginForm({
  role,
  roleHrefs,
  googleReady,
  passwordSaved = false,
}: {
  role: Role;
  /** Ready-made login address for each role, used by the switch. */
  roleHrefs: Record<Role, string>;
  /** Google login is switched on in Supabase; otherwise its button is left out. */
  googleReady: boolean;
  /** The person just set a new password: show a short confirmation. */
  passwordSaved?: boolean;
}) {
  const router = useRouter();
  const copy = COPY[role];

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showErrors, setShowErrors] = useState(false); // field errors appear only after the first submit
  const [notice, setNotice] = useState<Notice>({ kind: "none" });
  const [busy, setBusy] = useState(false);
  useLayoutEffect(() => removeCrane, []); // the crane leaves together with this page

  const emailError = showErrors && !isValidEmail(email) ? "Enter a valid email address." : undefined;
  const passwordError = showErrors && password === "" ? "Enter your password." : undefined;
  const locked = notice.kind === "locked";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowErrors(true);
    if (!isValidEmail(email) || password === "") return;

    setBusy(true);
    try {
      const result = await login({ role, email, password });
      switch (result.status) {
        case "ok":
          router.prefetch(dashboardPath(role), { kind: "full" }); // loads while the animation plays, so nobody waits for it
          await liftLoginCard();
          router.push(dashboardPath(role));
          return; // keep the button busy while the next page loads
        case "otp_required":
          await finishButton();
          router.push(verifyLoginPath(role));
          return;
        case "set_password":
          await finishButton();
          router.push(result.next); // temporary password was right: choose your own one now
          return;
        case "temp_password_expired":
          setNotice({ kind: "temp_expired" });
          break;
        case "invalid_credentials":
          setNotice({ kind: "invalid" });
          break;
        case "locked":
          setNotice({ kind: "locked" });
          break;
        case "wrong_role":
          setNotice({ kind: "wrong_role", actualRole: result.actualRole });
          break;
      }
    } catch {
      // Network or server problem: say so without the technical error. "Wrong password" would be untrue here.
      setNotice({ kind: "server_error" });
    }
    setBusy(false);
  }

  async function handleGoogle() {
    setBusy(true);
    try {
      const { next } = await continueWithGoogle({ role, intent: "login" });
      window.location.assign(next); // leaves our site: Google's own page
    } catch {
      setNotice({ kind: "google_error" });
      setBusy(false);
    }
  }

  return (
    <>
      <RoleSwitch role={role} hrefs={roleHrefs} />
      {/* The line stands still when the role is switched; only this word changes. */}
      <ScreenTitle title={<>Log in to your <span className="m-word">{copy.word}</span> account</>} />

      {/* Lock message: only after the 5th failed attempt, while the lock is active. */}
      {locked && (
        <Alert icon="lock_clock" title="Account temporarily locked">
          Too many failed attempts. Try again in 15 minutes.
        </Alert>
      )}

      {/* Right password, but the account belongs to the other portal. Offer the switch. */}
      {notice.kind === "wrong_role" && (
        <Alert tone="warning" title={`This is a ${ROLE_LABEL[notice.actualRole]} account`}>
          <Link
            href={roleHrefs[notice.actualRole]}
            replace
            className="underline font-semibold hover:opacity-80"
            onClick={() => setNotice({ kind: "none" })}
          >
            Switch to {ROLE_LABEL[notice.actualRole]} to continue
          </Link>
        </Alert>
      )}

      {passwordSaved && notice.kind === "none" && (
        <Alert tone="success" title="Password saved">Log in with your new password.</Alert>
      )}
      {notice.kind === "temp_expired" && (
        <Alert title="Your temporary password has expired">It was valid for 48 hours. Ask AmpliNxt for a new one, or use &quot;Forgot password?&quot;.</Alert>
      )}
      {notice.kind === "server_error" && <Alert title="Something went wrong">We could not log you in. Please try again.</Alert>}
      {notice.kind === "google_error" && (
        <Alert title="Google sign-in was cancelled or failed">Please try again.</Alert>
      )}

      {notice.kind === "invalid" && (
        <p role="alert" className="text-body-sm text-status-error text-center -mt-2 mb-4">
          Incorrect email or password.
        </p>
      )}

      {googleReady && (
        <>
          <GoogleButton onClick={handleGoogle} disabled={busy || locked}>
            Continue with Google
          </GoogleButton>
          <Divider>or log in with email</Divider>
        </>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField
          label={copy.emailLabel}
          type="email"
          name="email"
          autoComplete="email"
          maxLength={254}
          placeholder={copy.emailPlaceholder}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (notice.kind === "invalid") setNotice({ kind: "none" });
          }}
          error={emailError}
        />

        <PasswordField
          label="Password"
          labelCaps
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (notice.kind === "invalid") setNotice({ kind: "none" });
          }}
          error={passwordError}
          belowInput={
            <div className="flex justify-end mt-2">
              <Link
                href={forgotPasswordPath(role)}
                className="text-label-sm text-secondary hover:text-primary hover:underline transition-colors"
              >
                Forgot password?
              </Link>
            </div>
          }
        />

        <PrimaryButton loading={busy} disabled={locked} className="mt-2 sm:mt-6" icon={locked ? "lock" : "arrow_forward"}>
          Login
        </PrimaryButton>
      </form>

      <CardBand>
        <p className="text-body-md text-text-caption">
          {copy.newHere}
          <Link
            href={signupPath(role)}
            className="text-label-md text-primary-container hover:text-primary hover:underline ml-1 inline-flex items-center gap-0.5"
          >
            {copy.register}
            <Icon name="north_east" size={14} />
          </Link>
        </p>
      </CardBand>
    </>
  );
}
