import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { OtpScreen } from "@/components/auth/OtpScreen";
import { parseRole } from "@/lib/auth/role";
import { getCodeTarget } from "@/lib/auth/api";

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
  const maskedTarget = await getCodeTarget("email"); // masked email from the server session

  return (
    <AuthShell role={role}>
      <OtpScreen
        kind="email"
        role={role}
        maskedTarget={maskedTarget}
      />
    </AuthShell>
  );
}
