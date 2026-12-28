import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordFlow } from "@/components/auth/ForgotPasswordFlow";
import { parseRole } from "@/lib/auth/role";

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
      <ForgotPasswordFlow role={role} />
    </AuthShell>
  );
}
