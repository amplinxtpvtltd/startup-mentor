import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordFlow } from "@/components/auth/ForgotPasswordFlow";
import { parseRole } from "@/lib/auth/role";
// PROTOTYPE ONLY – remove before release: fake email, code and new password.
import { DEMO_ACCOUNTS, DEMO_NEW_PASSWORD, DEMO_OTP_CODES } from "@/demo/authDemo";

export const metadata: Metadata = { title: "Forgot password" };

/** Forgot / reset password (/forgot-password). The role only decides the badge and the "Back to login" link. */
export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const role = parseRole((await searchParams).role);

  return (
    <AuthShell role={role}>
      <ForgotPasswordFlow
        role={role}
        defaultEmail={DEMO_ACCOUNTS[role].email} // PROTOTYPE ONLY – remove before release
        defaultCode={DEMO_OTP_CODES.reset} // PROTOTYPE ONLY – remove before release
        defaultNewPassword={DEMO_NEW_PASSWORD} // PROTOTYPE ONLY – remove before release
      />
    </AuthShell>
  );
}
