import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { CompleteSignupForm } from "@/components/auth/CompleteSignupForm";
import { parseRole } from "@/lib/auth/role";
// PROTOTYPE ONLY – remove before release: fake Google profile and prefilled phone.
import { DEMO_GOOGLE_PROFILES, demoCompleteSignupDefaults } from "@/demo/authDemo";

export const metadata: Metadata = { title: "Complete your signup" };

/**
 * Complete signup after Google (/signup/complete).
 *
 * PRODUCTION: read the Google name and email from the signed-in session on the
 * server. If there is no Google session, redirect to /signup.
 * For now the profile comes from the demo data.
 */
export default async function CompleteSignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const role = parseRole((await searchParams).role);

  return (
    <AuthShell role={role} width="lg">
      <CompleteSignupForm
        role={role}
        profile={DEMO_GOOGLE_PROFILES[role]} // PROTOTYPE ONLY – remove before release
        defaults={demoCompleteSignupDefaults()} // PROTOTYPE ONLY – remove before release
      />
    </AuthShell>
  );
}
