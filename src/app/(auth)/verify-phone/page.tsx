import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { OtpScreen } from "@/components/auth/OtpScreen";
import { maskPhone } from "@/lib/format";
import { parseRole } from "@/lib/auth/role";
// PROTOTYPE ONLY – remove before release: fake phone, fake code.
import { DEMO_OTP_CODES, DEMO_PHONE } from "@/demo/authDemo";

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

  return (
    <AuthShell role={role}>
      <OtpScreen
        kind="phone"
        role={role}
        flow={flow}
        maskedTarget={maskPhone(DEMO_PHONE.countryCode, DEMO_PHONE.phone)} // PROTOTYPE ONLY – remove before release
        defaultCode={DEMO_OTP_CODES.phone} // PROTOTYPE ONLY – remove before release
      />
    </AuthShell>
  );
}
