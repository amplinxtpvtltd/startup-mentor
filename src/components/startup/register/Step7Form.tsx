"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import { CATEGORIES, DOMAINS, FUNDING, STAGES, TEAM_SIZES } from "@/lib/startup/options";
import { formatFileSize } from "@/lib/startup/onboarding";
import { REGISTRATION_DOCS, submitRegistration, WIZARD_STEPS, type RegistrationDrafts } from "@/lib/startup/registration";
import { findMissing, initialsOf, namedFounders, rupeesLabel } from "@/lib/startup/registrationReview";
import { displayHost, safeHttpsUrl } from "@/lib/safeUrl";
import { readStored } from "@/lib/storage";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: each step's demo values are used when nothing was typed.
import { DEMO_STEP1, DEMO_STEP2, DEMO_STEP3, DEMO_STEP4, DEMO_STEP5, DEMO_STEP6, draftKey } from "@/demo/startup/registrationDemo";
import { WizardFrame } from "./WizardFrame";

const TITLE = "Review & submit";
const SUBTITLE = "This is your one-page profile as mentors and investors will see it. Check it, then submit.";

/** Reads the six saved steps (PROTOTYPE ONLY: the browser's drafts, each falling back to its demo values). */
function loadDrafts(): RegistrationDrafts {
  const step3 = readStored(draftKey(3), DEMO_STEP3);
  return {
    step1: readStored(draftKey(1), DEMO_STEP1),
    step2: readStored(draftKey(2), DEMO_STEP2),
    // Drafts saved before the funding field existed get the demo value (same as step 3).
    step3: { ...step3, funding: step3.funding || DEMO_STEP3.funding },
    step4: readStored(draftKey(4), DEMO_STEP4),
    step5: readStored(draftKey(5), DEMO_STEP5),
    step6: readStored(draftKey(6), DEMO_STEP6),
  };
}

/** Step 7 of the registration wizard: Review & submit (Startup PRD S-07). */
export function Step7Form({ serverDrafts }: { serverDrafts: RegistrationDrafts | null }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <WizardFrame step={7} title={TITLE} subtitle={SUBTITLE} saving={false} width="5xl" onSubmit={() => undefined}>
        <div className="h-96" aria-hidden="true" />
      </WizardFrame>
    );
  }
  return <Step7Review serverDrafts={serverDrafts} />;
}

/** A titled block of the profile with an Edit link back to its step. */
function ProfileSection({ title, step, children }: { title: string; step: number; children: ReactNode }) {
  return (
    <section className="p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="text-label-sm uppercase tracking-wider text-text-caption">{title}</h3>
        <Link href={startupRoutes.registerStep(step)} className="inline-flex items-center gap-1 text-body-sm font-semibold text-primary-container hover:underline shrink-0">
          <Icon name="edit" size={16} />
          Edit
          <span className="sr-only"> {title}</span>
        </Link>
      </div>
      {children}
    </section>
  );
}

/** A labelled paragraph; a missing answer shows in red. */
function Para({ label, value }: { label: string; value: string }) {
  const text = value.trim();
  return (
    <div className="mb-4 last:mb-0">
      <p className="text-label-md text-text-heading mb-1">{label}</p>
      {text ? <p className="text-body-md text-on-surface-variant whitespace-pre-line">{text}</p> : <p className="text-body-md text-status-error italic">Not provided</p>}
    </div>
  );
}

function Step7Review({ serverDrafts }: { serverDrafts: RegistrationDrafts | null }) {
  const router = useRouter();
  const [drafts] = useState<RegistrationDrafts>(() => serverDrafts ?? loadDrafts());
  const { step1, step2, step3, step4, step5, step6 } = drafts;
  const missing = findMissing(drafts);
  const missingSteps = Object.keys(missing).map(Number);
  const founders = namedFounders(drafts);

  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  // Phones fold the checklist away once everything is complete; desktop always keeps it open.
  const isNarrow = () => window.matchMedia("(max-width: 1023px)").matches;
  const [checklistOpen, setChecklistOpen] = useState(() => missingSteps.length > 0 || !isNarrow());

  async function handleSubmit() {
    if (missingSteps.length) {
      setShowErrors(true);
      setChecklistOpen(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      requestAnimationFrame(() => summary.current?.focus({ preventScroll: true }));
      return;
    }
    setSubmitting(true);
    setSubmitError(false);
    try {
      await submitRegistration(drafts);
      router.push(startupRoutes.registerSuccess);
    } catch {
      setSubmitError(true);
      setSubmitting(false);
    }
  }

  const website = safeHttpsUrl(step1.website);
  const linkedin = safeHttpsUrl(step1.linkedin);
  const meta = [
    [step1.hqCity.trim(), step1.hqState.trim()].filter(Boolean).join(", "),
    step1.foundedYear.trim() ? `Founded ${step1.foundedYear === "before-2000" ? "before 2000" : step1.foundedYear}` : "",
  ].filter(Boolean);
  const stageLabel = STAGES[step3.stage as keyof typeof STAGES];
  const fundingLabel = FUNDING[step3.funding as keyof typeof FUNDING];
  const categoryLabel = CATEGORIES[step3.category as keyof typeof CATEGORIES];
  const contact = founders[Number(step6.contactPerson)];

  return (
    <WizardFrame step={7} title={TITLE} subtitle={SUBTITLE} saving={false} width="5xl" errorSteps={showErrors ? missingSteps : undefined} nextBusy={submitting} onSubmit={handleSubmit}>
      <div className="mb-5">
        <h1 className="text-headline-md text-text-heading">{TITLE}</h1>
        <p className="text-body-md text-text-caption mt-1">{SUBTITLE}</p>
      </div>

      {/* Shown only after Submit found missing mandatory data */}
      {showErrors && (
        <div ref={summary} role="alert" tabIndex={-1} className="mb-5 rounded-xl border border-status-error/40 bg-error-container/40 p-4 outline-hidden">
          <p className="flex items-center gap-2 text-label-md text-status-error">
            <Icon name="error" size={20} filled />
            Some required information is missing
          </p>
          <ul className="mt-2 space-y-1.5 pl-7">
            {missingSteps.map((n) => (
              <li key={n} className="text-body-sm text-status-error">
                {`Step ${n} — ${WIZARD_STEPS[n - 1]}: ${missing[n]?.join(", ")}. `}
                <Link href={startupRoutes.registerStep(n)} className="font-semibold underline">
                  Go to step {n}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {submitError && (
        <div role="alert" className="mb-5 rounded-xl border border-status-error/40 bg-error-container/40 p-4 text-body-sm text-status-error">
          We could not submit your application. Check your connection and try again.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Checklist: first on phones (collapsible), right column on desktop (sticky) */}
        <aside className="lg:col-span-4 lg:order-2 lg:sticky lg:top-32">
          <details
            className="group bg-surface-card rounded-xl shadow-sm"
            open={checklistOpen}
            onToggle={(event) => {
              const box = event.currentTarget;
              // Desktop: the header is not a toggle, so reopen it if it was closed.
              if (!isNarrow() && !box.open) box.open = true;
              else setChecklistOpen(box.open);
            }}
          >
            <summary className="flex items-center justify-between gap-3 p-4 cursor-pointer lg:cursor-default rounded-xl list-none [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center shrink-0">
                  <Icon name="fact_check" size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block text-title text-text-heading">Checklist</span>
                  <span className={`block text-body-sm ${missingSteps.length ? "text-status-error" : "text-status-success"}`}>
                    {missingSteps.length ? `${6 - missingSteps.length} of 6 complete` : "All 6 steps complete — ready to submit"}
                  </span>
                </span>
              </span>
              <Icon name="expand_more" size={24} className="text-text-caption transition-transform lg:hidden group-open:rotate-180" />
            </summary>
            <ol className="px-4 pb-4 space-y-1">
              {WIZARD_STEPS.slice(0, 6).map((name, i) => {
                const n = i + 1;
                const bad = !!missing[n];
                return (
                  <li key={name}>
                    <Link href={startupRoutes.registerStep(n)} className={`flex items-center justify-between gap-2 p-2 rounded-lg transition-colors ${bad ? "bg-error-container/40 hover:bg-error-container/60" : "hover:bg-surface-container-low"}`}>
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon name={bad ? "error" : "check_circle"} size={20} filled className={`shrink-0 ${bad ? "text-status-error" : "text-status-success"}`} />
                        <span className="min-w-0">
                          <span className={`block text-body-md truncate ${bad ? "text-status-error font-semibold" : "text-text-heading"}`}>{`${n}. ${name}`}</span>
                          {bad && <span className="block text-body-sm text-status-error truncate">{`Missing: ${missing[n]?.join(", ")}`}</span>}
                        </span>
                      </span>
                      <span className={`text-body-sm shrink-0 ${bad ? "text-status-error font-semibold" : "text-text-caption"}`}>{bad ? "Fix" : "Edit"}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </details>
        </aside>

        {/* One-page profile preview */}
        <article className="lg:col-span-8 lg:order-1 bg-surface-card rounded-xl shadow-sm overflow-hidden" aria-label="Startup profile preview">
          <div className="bg-linear-to-r from-primary to-gradient-start text-on-primary p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-14 h-14 rounded-xl bg-white text-primary-container text-headline-sm flex items-center justify-center shrink-0 shadow-sm">{initialsOf(step1.startupName)}</div>
                <div className="min-w-0">
                  <h2 className="text-headline-sm truncate">{step1.startupName.trim() || "Startup name missing"}</h2>
                  <p className="text-body-sm text-white/85 mt-0.5">{meta.join(" · ")}</p>
                  <p className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-body-sm">
                    {[
                      { icon: "language", url: website, linkedin: false },
                      { icon: "work", url: linkedin, linkedin: true },
                    ].map(
                      (link) =>
                        link.url && (
                          <a key={link.icon} href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-white/90 hover:text-white hover:underline">
                            <Icon name={link.icon} size={15} />
                            <span className="truncate max-w-[16rem]">{displayHost(link.url) + (link.linkedin ? new URL(link.url).pathname.replace(/\/$/, "") : "")}</span>
                          </a>
                        ),
                    )}
                  </p>
                </div>
              </div>
              <Link href={startupRoutes.registerStep(1)} className="shrink-0 inline-flex items-center gap-1 text-body-sm font-semibold text-white/90 hover:text-white hover:underline">
                <Icon name="edit" size={16} />
                Edit<span className="sr-only"> basic details</span>
              </Link>
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              {stageLabel && <span className="px-2.5 py-1 rounded-md text-body-sm font-semibold bg-white text-primary-container">{`Stage: ${stageLabel}`}</span>}
              {fundingLabel && <span className="px-2.5 py-1 rounded-md text-body-sm font-semibold bg-white text-primary-container">{`Funding: ${fundingLabel}`}</span>}
              {categoryLabel && <span className="px-2.5 py-1 rounded-md text-body-sm font-semibold bg-white/15 text-white">{categoryLabel}</span>}
              {step3.domains.map((d) => {
                const label = DOMAINS[d as keyof typeof DOMAINS];
                return label ? (
                  <span key={d} className="px-2.5 py-1 rounded-md text-body-sm font-semibold bg-white/15 text-white">
                    {label}
                  </span>
                ) : null;
              })}
            </div>
          </div>

          <div className="divide-y divide-border-subtle">
            <ProfileSection title="Business" step={4}>
              <Para label="Problem" value={step4.problem} />
              <Para label="Solution" value={step4.solution} />
              <Para label="Target audience" value={step4.customer} />
              <Para label="Business model" value={step4.model} />
              <Para label="Traction" value={step4.traction} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <p className="text-body-sm text-text-caption">Valuation</p>
                  <p className="text-label-md text-text-heading mt-0.5">{rupeesLabel(step4.valuation) || "Not shared"}</p>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <p className="text-body-sm text-text-caption">Competitors</p>
                  <p className="text-label-md text-text-heading mt-0.5">{step4.competitors.length ? step4.competitors.join(", ") : "None listed"}</p>
                </div>
              </div>
            </ProfileSection>

            <ProfileSection title="Founders & team" step={2}>
              {founders.length === 0 ? (
                <p className="text-body-md text-status-error italic">No founders added</p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {founders.map((f, i) => (
                      <div key={`${f.name}-${i}`} className="flex items-center gap-3 p-3 rounded-lg bg-surface-container-low min-w-0">
                        <span className="w-11 h-11 rounded-full bg-white text-primary-container text-label-md flex items-center justify-center shrink-0">{initialsOf(f.name)}</span>
                        <div className="min-w-0">
                          <p className="text-label-md text-text-heading truncate">{f.name.trim()}</p>
                          <p className="text-body-sm text-text-caption truncate">{f.role.trim() || "Role missing"}</p>
                          <p className="text-body-sm text-text-caption truncate">{f.email.trim()}</p>
                          <p className={`text-body-sm truncate ${f.phone.trim() ? "text-text-caption" : "text-status-error"}`}>{f.phone.trim() ? `+91 ${f.phone.trim()}` : "Mobile number missing"}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <span className="px-2.5 py-1 rounded-full bg-surface-container-low text-body-sm text-on-surface">{`Team size: ${TEAM_SIZES[step2.teamSize as keyof typeof TEAM_SIZES] ?? "not set"}`}</span>
                    {step2.members
                      .filter((m) => m.name.trim())
                      .map((m, i) => (
                        <span key={`${m.name}-${i}`} className="px-2.5 py-1 rounded-full bg-surface-container-low text-body-sm text-on-surface">
                          {m.name.trim() + (m.role.trim() ? ` — ${m.role.trim()}` : "")}
                        </span>
                      ))}
                  </div>
                </>
              )}
            </ProfileSection>

            <ProfileSection title="Documents" step={5}>
              <ul className="space-y-2">
                {REGISTRATION_DOCS.map((doc) => {
                  const file = step5[doc.id];
                  if (!file && !doc.required) return null; // optional and not uploaded: not listed
                  return (
                    <li key={doc.id} className={`flex items-center gap-3 p-3 rounded-lg ${file ? "bg-surface-container-low" : "bg-error-container/40"}`}>
                      <Icon name={file ? "description" : "error"} size={20} filled={!file} className={`shrink-0 ${file ? "text-primary-container" : "text-status-error"}`} />
                      <div className="min-w-0">
                        <p className={`text-label-md truncate ${file ? "text-text-heading" : "text-status-error"}`}>{doc.label}</p>
                        <p className={`text-body-sm truncate ${file ? "text-text-caption" : "text-status-error"}`}>{file ? `${file.name} · ${formatFileSize(file.size || 0)}` : "Not uploaded"}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </ProfileSection>

            <ProfileSection title="Contact & consent" step={6}>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ["Primary contact", contact ? contact.name.trim() : "Not selected"],
                  ...(contact ? [["Contact email & mobile", contact.email.trim() + (contact.phone.trim() ? ` · +91 ${contact.phone.trim()}` : " · mobile missing")]] : []),
                  ["Share profile with mentors", step6.consentShare ? "Yes" : "No — required"],
                  ["Share profile with investors", step6.consentInvestors ? "Yes" : "No"],
                  ["Program updates", step6.consentComms ? "Yes" : "No"],
                  ["Newsletter", step6.consentNewsletter ? "Subscribed" : "No"],
                ].map(([key, value]) => (
                  <div key={key} className="p-3 rounded-lg bg-surface-container-low">
                    <dt className="text-body-sm text-text-caption">{key}</dt>
                    <dd className="text-label-md text-text-heading mt-0.5">{value}</dd>
                  </div>
                ))}
              </dl>
            </ProfileSection>
          </div>
        </article>
      </div>
    </WizardFrame>
  );
}
