"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clearMoment, momentWaiting } from "@/components/motion/moments";
import { NightScene } from "@/components/motion/NightScene";
import { LogoutButton } from "@/components/portal/LogoutButton";
import { BrandMark } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { clearSignedCopy, type ApprovalData, type ApprovalState } from "@/lib/mentor/approval";
import { MENTOR_SUPPORT_EMAIL } from "@/lib/mentor/config";
import { formatDateGb } from "@/lib/mentor/format";
import { ONBOARDING_STEP_COUNT, type MentorStep1Draft, type MentorStep2Draft, type MentorStep3Draft, type MentorStep4Draft, type MentorStep7Draft, type OnboardingAccount } from "@/lib/mentor/onboarding";
import { DAYS, DOMAINS, EXPERIENCE, modelOf, STAGES } from "@/lib/mentor/profile";
import { mentorRoutes } from "@/lib/portal/routes";

/** How each state looks: card colours, icon, badge and header pill. */
const LOOK: Record<ApprovalState, { card: string; tile: string; icon: string; badge: string; badgeClass: string; dot: string }> = {
  pending: { card: "bg-warning-container/50 border-amber-200", tile: "bg-warning-container text-status-warning", icon: "hourglass_top", badge: "In review", badgeClass: "bg-warning-container text-status-warning", dot: "bg-status-warning" },
  changes: { card: "bg-error-container/30 border-red-200", tile: "bg-error-container text-status-error", icon: "edit_note", badge: "Changes requested", badgeClass: "bg-error-container text-status-error", dot: "bg-status-error" },
  rejected: { card: "bg-error-container/30 border-red-200", tile: "bg-error-container text-status-error", icon: "cancel", badge: "Not approved", badgeClass: "bg-error-container text-status-error", dot: "bg-status-error" },
  approved: { card: "bg-success-container border-green-200", tile: "bg-white text-status-success", icon: "check_circle", badge: "Approved", badgeClass: "bg-white text-status-success", dot: "bg-status-success" },
};

/** The mentor pages that unlock after approval. */
const FEATURES = [
  { title: "Startup Requests", icon: "mark_email_unread", sub: "Startups AmpliNxt assigns to you", href: mentorRoutes.requests },
  { title: "Sessions", icon: "calendar_today", sub: "Sessions AmpliNxt schedules for you", href: mentorRoutes.sessions },
  { title: "Find startups", icon: "rocket_launch", sub: "Startups you can offer to mentor", href: mentorRoutes.startups },
];

/** A card-style link or button of the status card. */
const buttonClass = (primary: boolean) => `inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg text-label-md ${primary ? "bg-primary-container text-on-primary hover:bg-primary-hover shadow-sm" : "bg-white text-primary-container border border-border-subtle hover:bg-surface-container-low"}`;

/**
 * Approval status (Mentor PRD M-15): where the mentor's application stands after submitting onboarding.
 * One status card at a time (in review, changes requested, not approved, approved), the application progress, and
 * the mentor pages (locked until approved). "View my profile" shows what the mentor sent.
 */
export function ApprovalStatusScreen({ data, account }: { data: ApprovalData; account: OnboardingAccount }) {
  const { state, items, answers, submittedAt } = data; // the status and the mentor's answers come from the server
  const look = LOOK[state];
  const router = useRouter();
  // The mentor just submitted: the night scene plays once over this page.
  const [scene, setScene] = useState(() => momentWaiting("submitted"));
  useEffect(clearMoment, []);
  const [clearing, setClearing] = useState<string | null>(null); // the item whose "Fix now" is running
  const [clearFailed, setClearFailed] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  /** "Fix now" on a rejected document: removes the old copy first, so step 6 opens with an empty uploader (PRD M-15). */
  async function fixDocument(item: ApprovalData["items"][number]) {
    if (!item.clearDoc) return;
    setClearFailed(null);
    setClearing(item.text);
    try {
      await clearSignedCopy(item.clearDoc);
      router.push(item.href);
    } catch {
      setClearing(null);
      setClearFailed(item.text);
    }
  }

  const fullName = answers.step1.fullName || account.fullName || "Mentor";
  const firstName = fullName.split(/\s+/)[0] ?? "Mentor";
  const initials = fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("");
  const open = state === "approved";

  // The application progress: four stages.
  const review = {
    pending: { s: "current", sub: "In review", icon: "hourglass_top", tone: "bg-warning-container text-status-warning" },
    changes: { s: "current", sub: "Changes requested", icon: "edit_note", tone: "bg-error-container text-status-error" },
    rejected: { s: "current", sub: "Not approved", icon: "close", tone: "bg-error-container text-status-error" },
    approved: { s: "done", sub: `Approved · ${formatDateGb(data.decidedAt)}`, icon: "", tone: "" },
  }[state];
  const stages = [
    { title: "Account created", sub: account.phoneVerified ? "Email and phone verified" : "Email verified", s: "done", icon: "", tone: "" },
    { title: "Onboarding submitted", sub: formatDateGb(submittedAt), s: "done", icon: "", tone: "" },
    { title: "AmpliNxt review", sub: review.sub, s: review.s, icon: review.icon, tone: review.tone },
    { title: "Active", sub: open ? "Profile visible to startups" : state === "rejected" ? "Not available" : "After approval", s: open ? "done" : "todo", icon: "", tone: "" },
  ];
  const doneCount = stages.filter((s) => s.s === "done").length;

  return (
    <div className="bg-surface font-sans text-body-md text-on-surface antialiased min-h-screen flex flex-col">
      {scene && <NightScene kind="submitted" floors={ONBOARDING_STEP_COUNT} title="Onboarding submitted" sub="AmpliNxt reviews it now." onDone={() => setScene(false)} />}
      {/* Top bar: brand + Mentor badge, status pill, initials, Log out. No search, bell or help here: those unlock after approval. */}
      <header className="sticky top-0 z-40 bg-surface-card/95 backdrop-blur border-b border-border-subtle">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={32} />
            <span className="text-title text-text-heading truncate">AECO Collective</span>
            <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-label-sm uppercase tracking-wider">Mentor</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-label-sm ${open ? "bg-success-container text-status-success" : look.badgeClass}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${look.dot}`} />
              <span>{open ? "Active" : look.badge}</span>
            </span>
            <span aria-hidden="true" className="w-8 h-8 rounded-full bg-primary-container text-on-primary text-label-sm flex items-center justify-center">
              {initials}
            </span>
            <LogoutButton role="mentor" className="hidden sm:inline-flex text-label-md text-secondary hover:text-primary hover:underline">
              Log out
            </LogoutButton>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-8">
        {/* Greeting + View my profile (larger screens: a button on the right) */}
        <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-headline-md text-text-heading">{`Hi ${firstName}`}</h1>
            <p className="text-body-md text-text-caption mt-1">{open ? "Welcome to the AECO Collective mentor network." : "Thanks for applying to the AECO Collective mentor network."}</p>
          </div>
          <button
            type="button"
            onClick={(event) => {
              opener.current = event.currentTarget;
              setSheetOpen(true);
            }}
            className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-surface-card shadow-sm text-label-md text-primary-container hover:bg-surface-container-low"
          >
            <Icon name="badge" size={18} />
            <span>View my profile</span>
          </button>
        </div>

        {/* Status card: one at a time */}
        <section className={`rounded-xl border p-5 sm:p-6 mb-5 ${look.card}`} aria-live="polite">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3 sm:gap-4">
              <span className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${look.tile}`}>
                <Icon name={look.icon} size={28} filled />
              </span>
              <div className="min-w-0">
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-label-sm mb-1 ${look.badgeClass}`}>{look.badge}</span>
                <h2 className="text-headline-sm text-text-heading">{state === "pending" ? "Your application is with AmpliNxt" : state === "changes" ? "AmpliNxt asked for a few changes" : state === "rejected" ? "Your application was not approved" : "You're now an AmpliNxt mentor"}</h2>
                <p className="text-body-md text-on-surface-variant mt-1 break-words">
                  {state === "pending"
                    ? `Submitted on ${formatDateGb(submittedAt)}. AmpliNxt is reviewing your profile. The result appears on this page.`
                    : state === "changes"
                      ? data.note
                      : state === "rejected"
                        ? `Reason from AmpliNxt: ${data.rejectReason}`
                        : `Approved on ${formatDateGb(data.decidedAt)}. Your profile is visible to startups.`}
                </p>
              </div>
            </div>
            {(state === "approved" || state === "rejected") && (
              <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                {state === "approved" && (
                  <Link href={mentorRoutes.dashboard} className={buttonClass(true)}>
                    <span>Go to dashboard</span>
                    <Icon name="arrow_forward" size={18} />
                  </Link>
                )}
                {state === "rejected" && MENTOR_SUPPORT_EMAIL && (
                  <a href={`mailto:${MENTOR_SUPPORT_EMAIL}?subject=${encodeURIComponent("Mentor application")}`} className={buttonClass(true)}>
                    <span>Contact AmpliNxt</span>
                    <Icon name="mail" size={18} />
                  </a>
                )}
              </div>
            )}
          </div>
          {/* Changes requested: each item with "Fix now" going to its step */}
          {state === "changes" && (
            <ul className="mt-4 space-y-2">
              {items.map((item) => (
                <li key={item.text} className="p-3 rounded-lg bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <Icon name="error" size={18} filled className="text-status-error shrink-0 mt-px" />
                    <span className="text-body-md text-text-heading">{item.text}</span>
                  </div>
                  {clearFailed === item.text && <span role="alert" className="text-body-sm text-status-error">We couldn&apos;t open this. Try again.</span>}
                  {item.clearDoc ? (
                    <button type="button" disabled={clearing !== null} onClick={() => void fixDocument(item)} className={`${buttonClass(false)} self-end sm:self-auto shrink-0 disabled:opacity-60`}>
                      <span>{`Fix now · Step ${item.step}`}</span>
                      <Icon name="arrow_forward" size={18} />
                    </button>
                  ) : (
                    <Link href={item.href} className={`${buttonClass(false)} self-end sm:self-auto shrink-0`}>
                      <span>{`Fix now · Step ${item.step}`}</span>
                      <Icon name="arrow_forward" size={18} />
                    </Link>
                  )}
                </li>
              ))}
              {/* After fixing: the last step sends everything to AmpliNxt again. */}
              <li className="pt-1 flex justify-end">
                <Link href={mentorRoutes.onboardingStep(7)} className={buttonClass(true)}>
                  <span>Review and send again</span>
                  <Icon name="arrow_forward" size={18} />
                </Link>
              </li>
            </ul>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Application progress: 4 stages */}
          <section className="lg:col-span-5 bg-surface-card rounded-xl shadow-sm p-5 sm:p-6" aria-labelledby="progress-title">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 id="progress-title" className="text-title text-text-heading">Application progress</h2>
              <span className="text-label-sm uppercase tracking-wider text-text-caption">{`Step ${Math.min(doneCount + (open ? 0 : 1), 4)} of 4`}</span>
            </div>
            <ol className="relative space-y-5">
              {stages.map((stage, index) => (
                <li key={stage.title} aria-current={stage.s === "current" ? "step" : undefined} className="relative flex items-start gap-3">
                  {index < stages.length - 1 && <span className={`absolute left-4 top-9 -bottom-4 w-0.5 ${stage.s === "done" ? "bg-status-success/40" : "bg-border-subtle"}`} />}
                  <span className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${stage.s === "done" ? "bg-success-container text-status-success" : stage.s === "current" ? stage.tone : "bg-surface-container-low text-text-caption"}`}>
                    <Icon name={stage.s === "done" ? "check" : stage.s === "current" ? stage.icon : "lock"} size={18} />
                  </span>
                  <div className="pt-1 min-w-0">
                    <p className={`text-label-md ${stage.s === "todo" ? "text-text-caption" : "text-text-heading"}`}>{stage.title}</p>
                    <p className="text-body-sm text-text-caption">{stage.sub}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Mentor pages: locked until approved, links when approved */}
          <section className="lg:col-span-7 bg-surface-card rounded-xl shadow-sm p-5 sm:p-6" aria-labelledby="features-title">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 id="features-title" className="text-title text-text-heading">{open ? "Your mentor tools" : "Unlocks after approval"}</h2>
              <span className={`inline-flex items-center gap-1 text-label-sm ${open ? "text-status-success" : "text-text-caption"}`}>
                <Icon name={open ? "check_circle" : "lock"} size={14} />
                <span>{open ? "Unlocked" : "Locked"}</span>
              </span>
            </div>
            <p className="text-body-sm text-text-caption mb-4">{open ? "Everything is ready. Start from the dashboard or open a page below." : "You can use these pages once AmpliNxt approves your application."}</p>
            <ul className="space-y-3">
              {FEATURES.map((feature) => {
                const inner = (
                  <>
                    <span className="flex items-center gap-3 min-w-0">
                      <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${open ? "bg-white text-primary-container shadow-sm" : "bg-white/70 text-text-caption"}`}>
                        <Icon name={feature.icon} size={20} />
                      </span>
                      <span className="flex flex-col min-w-0">
                        <span className={`text-label-md truncate ${open ? "text-text-heading" : "text-on-surface-variant"}`}>{feature.title}</span>
                        <span className="text-body-sm text-text-caption truncate">{feature.sub}</span>
                      </span>
                    </span>
                    <Icon name={open ? "chevron_right" : "lock"} size={20} className="text-text-caption shrink-0" />
                  </>
                );
                return (
                  <li key={feature.title}>
                    {open ? (
                      <Link href={feature.href} className="flex items-center justify-between gap-3 p-4 rounded-xl bg-surface-container-low hover:bg-surface-container-high transition-colors">
                        {inner}
                      </Link>
                    ) : (
                      <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-surface-container-low/60">{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Phones: View my profile as a full-width row (larger screens use the button by the greeting) */}
        <button
          type="button"
          onClick={(event) => {
            opener.current = event.currentTarget;
            setSheetOpen(true);
          }}
          className="sm:hidden mt-5 w-full flex items-center justify-between p-4 rounded-xl bg-surface-card shadow-sm text-left"
        >
          <span className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-full bg-surface-container-low text-primary-container flex items-center justify-center shrink-0">
              <Icon name="badge" size={20} />
            </span>
            <span className="flex flex-col">
              <span className="text-label-md text-text-heading">View my profile</span>
              <span className="text-body-sm text-text-caption">The details you sent to AmpliNxt</span>
            </span>
          </span>
          <Icon name="chevron_right" size={20} className="text-text-caption" />
        </button>
        <LogoutButton role="mentor" className="sm:hidden mt-4 block w-full text-center text-label-md text-secondary hover:underline">
          Log out
        </LogoutButton>
      </main>

      <ProfileSheet open={sheetOpen} onClose={() => { setSheetOpen(false); requestAnimationFrame(() => opener.current?.focus()); }} answers={answers} account={account} fullName={fullName} initials={initials} />
    </div>
  );
}

/** A titled grey box of the profile sheet. */
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section>
    <h3 className="text-label-sm uppercase tracking-wider text-text-caption mb-2">{title}</h3>
    <div className="p-4 rounded-lg bg-surface-container-low space-y-2">{children}</div>
  </section>
);
/** One label and value line. */
const Line = ({ k, v }: { k: string; v?: string }) => (
  <div className="flex items-start justify-between gap-3">
    <span className="text-body-sm text-text-caption shrink-0">{k}</span>
    <span className="text-label-md text-text-heading text-right break-words min-w-0">{v || "—"}</span>
  </div>
);


/** What the mentor submitted: personal, professional, expertise, engagement and signed documents (a centred card, or a bottom sheet on phones). */
function ProfileSheet({ open, onClose, answers, account, fullName, initials }: { open: boolean; onClose: () => void; answers: { step1: MentorStep1Draft; step2: MentorStep2Draft; step3: MentorStep3Draft; step4: MentorStep4Draft; step7: MentorStep7Draft }; account: OnboardingAccount; fullName: string; initials: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    document.body.classList.add("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, [open]);

  const { step1: s1, step2: s2, step3: s3, step4: s4, step7: s7 } = answers;
  const domains = [...s3.domains.filter((d) => d !== "other").map((d) => (DOMAINS as Record<string, string>)[d] ?? d), ...(s3.domains.includes("other") ? s3.otherDomains : [])];

  return (
    <dialog
      ref={ref}
      aria-labelledby="sheet-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="m-0 p-0 w-full max-w-none h-full max-h-none bg-transparent text-on-surface open:flex items-end sm:items-center justify-center sm:p-4 backdrop:bg-on-surface/40"
    >
      {open && (
        <div className="relative w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-surface-card rounded-t-2xl sm:rounded-xl shadow-2xl outline-hidden">
          <div className="sticky top-0 bg-surface-card px-5 pt-4 pb-3 border-b border-border-subtle flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span aria-hidden="true" className="w-10 h-10 rounded-lg bg-primary-container text-on-primary text-label-md flex items-center justify-center shrink-0">
                {initials}
              </span>
              <div className="min-w-0">
                <h2 id="sheet-title" className="text-title text-text-heading truncate">{fullName}</h2>
                <p className="text-body-sm text-text-caption truncate">{[s2.designation, s2.organisation].filter(Boolean).join(", ")}</p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="p-5 space-y-5">
            <Section title="Personal">
              <Line k="Email" v={account.email} />
              <Line k="Phone" v={account.phone} />
              <Line k="Location" v={[s1.city, s1.state].filter(Boolean).join(", ")} />
            </Section>
            <Section title="Professional">
              <Line k="Experience" v={EXPERIENCE[s2.experience]} />
              <p className="text-body-md text-on-surface break-words">{s2.bio || "No bio added."}</p>
            </Section>
            <Section title="Expertise">
              <div className="flex flex-wrap gap-1.5">
                {(domains.length ? domains : ["No domains chosen"]).map((d) => (
                  <span key={d} className="px-2.5 py-1 rounded-full bg-white text-primary-container text-label-sm">
                    {d}
                  </span>
                ))}
              </div>
              <Line k="Skills" v={s3.skills.join(", ")} />
              <Line k="Stages" v={s3.stages.map((x) => (STAGES as Record<string, string>)[x] ?? x).join(", ")} />
            </Section>
            <Section title="Engagement">
              <Line k="Model" v={modelOf(s4.model).label} />
              {modelOf(s4.model).note && <Line k="Note" v={s4.note} />}
              <Line k="Days" v={DAYS.filter((d) => s4.days.includes(d.id)).map((d) => d.label).join(", ")} />
            </Section>
            <Section title="Signed documents">
              <Line k="NDA" v={s7.nda ? s7.nda.name : "Not uploaded"} />
              <Line k="MoA" v={s7.moa ? s7.moa.name : "Not uploaded"} />
            </Section>
          </div>
          <div className="px-5 pb-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <button type="button" onClick={onClose} className="w-full sm:w-auto sm:float-right h-10 px-5 rounded-lg bg-primary-container text-on-primary text-label-md hover:bg-primary-hover">
              Close
            </button>
            <div className="clear-both" />
          </div>
        </div>
      )}
    </dialog>
  );
}
