/**
 * Login code page (SA-08, Superadmin PRD §2.2; prototype `code/superadmin/login-otp.html`).
 *
 * Server Component: reads the login challenge from the httpOnly cookie set by the password
 * step. No cookie (opened directly, or more than 10 minutes passed) → back to the login page,
 * keeping the safe `?next=` address. The masked email comes from the server, never from
 * the address bar. No demo code (production).
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { VerifyLoginForm } from "@/components/auth/VerifyLoginForm";
import { authRoutes } from "@/lib/routes";
import { readChallenge, safeNext, withNext } from "../challenge";

export const metadata: Metadata = { title: "Two-step login" };

export default async function VerifyLoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next);
  const challenge = await readChallenge();
  if (!challenge) redirect(withNext(authRoutes.login, next));

  return (
    <AuthShell labelledBy="otp-heading">
      <VerifyLoginForm maskedEmail={challenge.maskedEmail} next={next} loginHref={withNext(authRoutes.login, next)} />
    </AuthShell>
  );
}
