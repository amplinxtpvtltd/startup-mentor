import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { parseRole, ROLES, type Role } from "@/lib/auth/role";
import { loginPath } from "@/lib/auth/routes";
// PROTOTYPE ONLY – remove before release: fake prefilled login values.
import { demoLoginDefaults } from "@/demo/authDemo";

export const metadata: Metadata = { title: "Login" };

/**
 * Login page (/login). The Startup / Mentor choice comes from `?role=`.
 * Reading `searchParams` makes this page render per request, which is what we
 * want: the role is in the address, so the server draws the right form.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const role = parseRole((await searchParams).role);

  // The login address for each role, used by the Startup / Mentor switch.
  const roleHrefs = Object.fromEntries(ROLES.map((r) => [r, loginPath(r)])) as Record<Role, string>;

  return (
    <AuthShell role={role}>
      <LoginForm
        key={role} // a new role starts a fresh form
        role={role}
        roleHrefs={roleHrefs}
        defaults={demoLoginDefaults(role)} // PROTOTYPE ONLY – remove before release
      />
    </AuthShell>
  );
}
