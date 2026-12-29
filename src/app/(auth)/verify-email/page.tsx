import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { OtpScreen } from "@/components/auth/OtpScreen";
import { parseRole } from "@/lib/auth/role";
import { redirect } from "next/navigation";
import { getSignupEmail, phoneStepReady } from "@/lib/auth/flow";
import { signupPath } from "@/lib/auth/routes";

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
  const maskedTarget = await getSignupEmail(); // masked email of the signup in progress
  // No signup in progress (opened directly, or too old): start again.
  if (!maskedTarget) redirect(signupPath(role));

  return (
    <AuthShell role={role}>
      <OtpScreen
        kind="email"
        role={role}
        maskedTarget={maskedTarget}
        phoneStep={phoneStepReady()}
      />
    </AuthShell>
  );
}
