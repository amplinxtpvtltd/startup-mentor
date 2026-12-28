import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { CompleteSignupForm } from "@/components/auth/CompleteSignupForm";
import { parseRole } from "@/lib/auth/role";
import { getGoogleProfile } from "@/lib/auth/api";

export const metadata: Metadata = { title: "Complete your signup" };

/**
 * Complete signup after Google (/signup/complete).
 *
 * The Google name and email come from the signed-in session on the server
 * (`getGoogleProfile`). PRODUCTION: if there is no Google session, redirect to /signup.
 */
export default async function CompleteSignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const role = parseRole((await searchParams).role);
  const profile = await getGoogleProfile();

  return (
    <AuthShell role={role} width="lg">
      <CompleteSignupForm role={role} profile={profile} />
    </AuthShell>
  );
}
