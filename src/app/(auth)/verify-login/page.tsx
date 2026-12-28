import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { OtpScreen } from "@/components/auth/OtpScreen";
import { parseRole } from "@/lib/auth/role";
import { getCodeTarget } from "@/lib/auth/api";

export const metadata: Metadata = { title: "Confirm it's you" };

/**
 * Login code screen (/verify-login): shown only when a login looks unusual
 * (new device, or several failed passwords first). The server decides that.
 *
 * PRODUCTION: only reachable right after a correct password; the server keeps a
 * short-lived "password OK, code pending" state. Without it, redirect to /login.
 */
export default async function VerifyLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const role = parseRole((await searchParams).role);
  const maskedTarget = await getCodeTarget("login"); // masked email from the server session

  return (
    <AuthShell role={role}>
      <OtpScreen
        kind="login"
        role={role}
        maskedTarget={maskedTarget}
      />
    </AuthShell>
  );
}
