/**
 * Forgot password page (SA-09, Superadmin PRD §2.2; prototype `code/superadmin/forgot-password.html`).
 * Server Component: only the card frame; the form and its "Check your email" result are client-side.
 * No prefilled demo email (production).
 */
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell labelledBy="forgot-heading">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
