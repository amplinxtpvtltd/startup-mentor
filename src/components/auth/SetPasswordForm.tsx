"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { finishButton } from "@/components/motion/buttonTick";
import { Alert } from "@/components/ui/Alert";
import { PrimaryButton } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { setPasswordWithLink } from "@/lib/auth/api";
import { forgotPasswordPath } from "@/lib/auth/routes";
import { isStrongPassword } from "@/lib/validation";
import { ScreenTitle } from "./AuthShell";

/** New password + confirm, sent with the one-time token. Then the login page opens. The server repeats every check. */
export function SetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  // "expired" = the link is too old or was used; "failed" = server or network problem (try again).
  const [problem, setProblem] = useState<"none" | "expired" | "failed">(token ? "none" : "expired");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = {
      password: isStrongPassword(password) ? undefined : "Password doesn't meet the requirements above.",
      confirm: confirm !== "" && confirm === password ? undefined : "Passwords don't match.",
    };
    setErrors(found);
    if (found.password || found.confirm) return;

    setBusy(true);
    setProblem("none");
    try {
      const result = await setPasswordWithLink(token, password);
      if (result.status === "ok") {
        await finishButton();
        router.push(`${result.loginHref}${result.loginHref.includes("?") ? "&" : "?"}password=saved`);
        return; // keep the button busy while the login page loads
      }
      setProblem("expired");
    } catch {
      setProblem("failed");
    }
    setBusy(false);
  }

  return (
    <>
      <ScreenTitle title="Set your password">Choose a password that only you know. You use it from now on to log in.</ScreenTitle>
      {problem === "expired" && (
        <Alert title="This link is no longer valid">
          Links work once and for a limited time.{" "}
          <Link href={forgotPasswordPath("mentor")} className="underline font-semibold">
            Get a code by email instead
          </Link>
        </Alert>
      )}
      {problem === "failed" && <Alert title="Something went wrong">Your password was not saved. Please try again.</Alert>}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <PasswordField label="New password" name="new-password" autoComplete="new-password" showStrength value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password} />
        <PasswordField label="Confirm password" name="confirm-password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} error={errors.confirm} />
        <PrimaryButton loading={busy} disabled={problem === "expired"}>
          Save password
        </PrimaryButton>
      </form>
    </>
  );
}
