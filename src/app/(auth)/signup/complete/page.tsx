import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { CompleteSignupForm } from "@/components/auth/CompleteSignupForm";
import { parseRole } from "@/lib/auth/role";
import { redirect } from "next/navigation";
import { getGoogleProfile, phoneStepReady } from "@/lib/auth/flow";
import { signupPath } from "@/lib/auth/routes";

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
  // Opened directly, or already registered: start at the signup page.
  if (!profile) redirect(signupPath(role));

  return (
    <AuthShell role={role} width="lg">
      <CompleteSignupForm role={role} profile={profile} phoneStep={phoneStepReady()} />
    </AuthShell>
  );
}
