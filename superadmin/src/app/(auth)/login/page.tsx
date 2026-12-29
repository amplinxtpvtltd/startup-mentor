/**
 * Login page (SA-07, Superadmin PRD §2.2; prototype `code/superadmin/login.html`).
 *
 * Server Component: draws the card frame and passes the safe `?next=` address (where the
 * person was going before the proxy sent them here) to the form, so it survives both
 * login steps. An unsafe or foreign `next` is dropped (open-redirect protection).
 * No demo account and no prefilled values (production).
 */
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { safeNext } from "./challenge";

export const metadata: Metadata = { title: "Super Admin login" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell labelledBy="login-heading">
      <LoginForm next={safeNext(next)} />
    </AuthShell>
  );
}
