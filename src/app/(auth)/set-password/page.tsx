import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SetPasswordForm } from "@/components/auth/SetPasswordForm";

export const metadata: Metadata = { title: "Set your password", referrer: "no-referrer" }; // the address holds a one-time token

/**
 * "Set your password" (/set-password?token=…): a mentor added by AmpliNxt opens it from the email, or comes here
 * after logging in with a temporary password. The server checks the one-time link when the form is sent.
 */
export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell role="mentor">
      <SetPasswordForm token={typeof token === "string" ? token : ""} />
    </AuthShell>
  );
}
