import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { parseRole, ROLES, type Role } from "@/lib/auth/role";
import { signupPath } from "@/lib/auth/routes";
// PROTOTYPE ONLY – remove before release: fake prefilled signup values.
import { demoSignupDefaults } from "@/demo/authDemo";

export const metadata: Metadata = { title: "Sign up" };

/**
 * Signup page (/signup). The Startup / Mentor choice comes from `?role=`.
 *
 * `?google=failed` or `?google=registered` is how the Google sign-in return
 * page tells us something went wrong, so this page shows the matching message.
 */
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const role = parseRole(query.role);
  const googleError = query.google === "failed" || query.google === "registered" ? query.google : undefined;

  const roleHrefs = Object.fromEntries(ROLES.map((r) => [r, signupPath(r)])) as Record<Role, string>;

  return (
    <AuthShell role={role} width="lg">
      <SignupForm
        key={role} // a new role starts a fresh form
        role={role}
        roleHrefs={roleHrefs}
        googleError={googleError}
        defaults={demoSignupDefaults(role)} // PROTOTYPE ONLY – remove before release
      />
    </AuthShell>
  );
}
