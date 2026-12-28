import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { OtpScreen } from "@/components/auth/OtpScreen";
import { parseRole } from "@/lib/auth/role";
import { getCodeTarget } from "@/lib/auth/api";

export const metadata: Metadata = { title: "Verify your phone number" };

/**
 * Phone code screen (/verify-phone), the last signup step.
 * `?flow=google` means the person signed up with Google (two steps instead of three).
 *
 * PRODUCTION: the phone number to show comes from the signup session on the server.
 */
export default async function VerifyPhonePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const role = parseRole(query.role);
  const flow = query.flow === "google" ? "google" : "email";
  const maskedTarget = await getCodeTarget("phone"); // masked number from the server session

  return (
    <AuthShell role={role}>
      <OtpScreen
        kind="phone"
        role={role}
        flow={flow}
        maskedTarget={maskedTarget}
      />
    </AuthShell>
  );
}
