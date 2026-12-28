import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { formatDayMonth } from "@/lib/datetime";
import { startupRoutes } from "@/lib/portal/routes";
import { ONBOARDING_DOCS, type OnboardingProgress } from "@/lib/startup/onboarding";
import { Confetti } from "./Confetti";

/**
 * The card at the top of Onboarding. Exactly one shows, chosen by the onboarding status:
 *  in-progress  green "You've been selected": documents still to upload
 *  pending      amber: AmpliNxt is verifying (Boot Camp, Mentors and Investor Connect stay locked)
 *  rejected     red: AmpliNxt asked for a re-upload (reviewer note + button to the upload box)
 *  verified     success: "You're onboarded!" with shortcuts to the three sections that are now open
 *
 * `aria-live="polite"` on the wrapper tells screen readers when the card changes.
 */
export function StatusCard({ progress, onReupload }: { progress: OnboardingProgress; onReupload: () => void }) {
  return (
    <div aria-live="polite">
      {progress.status === "in-progress" && <InProgressCard />}
      {progress.status === "pending" && <PendingCard submittedAt={progress.submittedAt} />}
      {progress.status === "rejected" && <RejectedCard progress={progress} onReupload={onReupload} />}
      {progress.status === "verified" && <VerifiedCard celebrate={!!progress.celebrate} />}
    </div>
  );
}

function InProgressCard() {
  return (
    <section className="relative overflow-hidden rounded-xl bg-status-success/10 p-4 sm:p-6">
      <div className="flex items-start gap-3 sm:gap-4">
        <span className="w-11 h-11 rounded-full bg-status-success text-white flex items-center justify-center shrink-0">
          <Icon name="celebration" size={22} filled />
        </span>
        <div className="min-w-0">
          <h2 className="text-title text-[#065F46]">You&apos;ve been selected — complete onboarding to unlock full access</h2>
          <p className="text-body-md text-[#047857] mt-1">Download, sign and upload the two documents below. AmpliNxt will verify them.</p>
        </div>
      </div>
    </section>
  );
}

function PendingCard({ submittedAt }: { submittedAt?: number }) {
  return (
    <section className="relative overflow-hidden rounded-xl bg-surface-card border border-border-subtle shadow-sm p-4 sm:p-6">
      <span aria-hidden="true" className="absolute top-0 inset-x-0 h-1 bg-status-warning" />
      <div className="flex items-start gap-3 sm:gap-4">
        <span className="w-11 h-11 rounded-xl bg-warning-container text-status-warning flex items-center justify-center shrink-0">
          <Icon name="schedule" size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-warning-container text-status-warning text-label-sm">Verification in progress</span>
          <h2 className="text-title sm:text-headline-sm text-text-heading mt-2">
            Documents submitted on <span>{submittedAt ? formatDayMonth(submittedAt) : "—"}</span>. AmpliNxt is verifying them.
          </h2>
          <p className="text-body-md text-on-surface-variant mt-1">You will get an email when verification is done.</p>
          {/* What stays locked until verification finishes */}
          <div className="flex flex-wrap gap-2 mt-3">
            {["Boot Camp", "Mentors", "Investor Connect"].map((label) => (
              <span key={label} className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-surface-container-low text-on-surface-variant text-label-sm">
                <Icon name="lock" size={15} className="text-outline" />
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function RejectedCard({ progress, onReupload }: { progress: OnboardingProgress; onReupload: () => void }) {
  // The title names the signed copies that must be uploaded again.
  const redo = ONBOARDING_DOCS.filter((doc) => !progress.uploads[doc.key]).map((doc) => `Signed ${doc.title}`);
  return (
    <section className="relative overflow-hidden rounded-xl bg-surface-card border border-border-subtle shadow-sm p-4 sm:p-6">
      <span aria-hidden="true" className="absolute top-0 inset-x-0 h-1 bg-status-error" />
      <div className="flex items-start gap-3 sm:gap-4">
        <span className="w-11 h-11 rounded-xl bg-error-container text-status-error flex items-center justify-center shrink-0">
          <Icon name="error" size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-container text-status-error text-label-sm">Action required</span>
          <h2 className="text-title sm:text-headline-sm text-text-heading mt-2">{`Re-upload needed${redo.length ? `: ${redo.join(", ")}` : ""}`}</h2>
          <div className="mt-3 p-3 rounded-lg bg-surface-container-low flex items-start gap-2.5 max-w-3xl">
            <Icon name="rate_review" size={18} className="text-status-error shrink-0" />
            <div className="min-w-0">
              <p className="text-label-sm uppercase tracking-wider text-status-error">Reviewer note</p>
              <p className="text-body-md text-on-surface-variant mt-0.5">{progress.rejectReason || "Please upload a clear, fully signed copy."}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onReupload}
            className="mt-4 w-full sm:w-auto h-11 px-5 rounded-lg bg-status-error hover:opacity-90 text-white text-label-md flex items-center justify-center gap-2 shadow-sm"
          >
            <Icon name="upload" size={18} />
            Re-upload document
          </button>
        </div>
      </div>
    </section>
  );
}

const OPEN_SECTIONS = [
  { href: startupRoutes.bootCamp, icon: "school", iconClass: "text-primary-container", title: "Boot Camp", note: "Workshops and sessions" },
  { href: startupRoutes.mentors, icon: "supervisor_account", iconClass: "text-secondary", title: "Mentors", note: "1-on-1 mentoring sessions" },
  { href: startupRoutes.investorConnect, icon: "handshake", iconClass: "text-primary-container", title: "Investor Connect", note: "Investor intro requests" },
];

/** "You're onboarded!" card. `celebrate` (from the server) plays the confetti once, right after verification. */
function VerifiedCard({ celebrate }: { celebrate: boolean }) {
  return (
    <section className="relative overflow-hidden rounded-xl bg-surface-card border border-border-subtle shadow-sm p-4 sm:p-6">
      <span aria-hidden="true" className="absolute top-0 inset-x-0 h-1.5 bg-linear-to-r from-gradient-start to-gradient-end" />
      <Confetti play={celebrate} />
      <div className="flex items-start gap-3 sm:gap-4">
        <span className="w-11 h-11 rounded-xl bg-status-success/10 text-status-success flex items-center justify-center shrink-0">
          <Icon name="celebration" size={24} filled />
        </span>
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-status-success/10 text-status-success text-label-sm">
            <Icon name="verified" size={14} filled />
            Onboarded
          </span>
          <h2 className="text-headline-sm text-text-heading mt-2">You&apos;re onboarded! Full access unlocked</h2>
          <p className="text-body-md text-on-surface-variant mt-1">Boot Camp, Mentors and Investor Connect are now open.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5">
        {OPEN_SECTIONS.map((section) => (
          <Link key={section.href} href={section.href} className="group flex md:flex-col items-center md:items-start gap-3 p-4 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors">
            <span className={`w-10 h-10 rounded-lg bg-surface-card flex items-center justify-center shadow-sm shrink-0 ${section.iconClass}`}>
              <Icon name={section.icon} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-title text-text-heading">{section.title}</span>
              <span className="block text-body-sm text-text-caption">{section.note}</span>
            </span>
            <span className="text-label-md text-primary-container flex items-center gap-1 shrink-0">
              Explore
              <Icon name="arrow_forward" size={16} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
