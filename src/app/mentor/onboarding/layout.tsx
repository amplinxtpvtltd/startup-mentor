import { ToastProvider } from "@/components/ui/Toast";

/**
 * Frame for the Mentor onboarding wizard (steps 1 to 7 and the approval status). These screens are outside the
 * portal group: the mentor is not active yet, so there is no side menu.
 * They render on every request because they read the signed-in mentor.
 */
export const dynamic = "force-dynamic";

export default function MentorOnboardingLayout({ children }: { children: React.ReactNode }) {
  // data-portal="mentor" switches on the Mentor look (amber warning colour, 18px small headlines) used by the shared styles.
  return (
    <div data-portal="mentor">
      <ToastProvider variant="mentor">{children}</ToastProvider>
    </div>
  );
}
