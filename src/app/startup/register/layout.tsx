import { ToastProvider } from "@/components/ui/Toast";

/**
 * Frame of the registration wizard (/startup/register/...). Unlike the logged-in portal there is no
 * side menu: the founder has not submitted yet. Each step draws its own top bar, stepper and action bar.
 *
 * Rendered on every request (not at build time) because the page depends on the signed-in founder.
 * PRODUCTION: redirect to Login when there is no session, and to the dashboard when the application
 * was already submitted (the wizard is for startups in state REGISTERING only).
 */
export const dynamic = "force-dynamic";

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <ToastProvider>{children}</ToastProvider>;
}
