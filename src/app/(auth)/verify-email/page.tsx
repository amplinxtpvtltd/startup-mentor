import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { OtpScreen } from "@/components/auth/OtpScreen";
import { maskEmail } from "@/lib/format";
import { parseRole } from "@/lib/auth/role";
// PROTOTYPE ONLY – remove before release: fake email, fake code.
import { DEMO_ACCOUNTS, DEMO_OTP_CODES } from "@/demo/authDemo";

export const metadata: Metadata = { title: "Verify your email" };

/**
 * Email code screen (/verify-email), step 2 of email signup.
 *
 * PRODUCTION: the email to show comes from the signup session on the server,
 * never from the page address (so nobody can display another person's address).
 */
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const role = parseRole((await searchParams).role);

  return (
    <AuthShell role={role}>
      <OtpScreen
        kind="email"
        role={role}
        maskedTarget={maskEmail(DEMO_ACCOUNTS[role].email)} // PROTOTYPE ONLY – remove before release
        defaultCode={DEMO_OTP_CODES.email} // PROTOTYPE ONLY – remove before release
      />
    </AuthShell>
  );
}
