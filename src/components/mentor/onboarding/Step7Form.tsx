"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { BIO_MAX, BIO_MIN, onboardingStepHref, saveOnboardingDraft, submitOnboarding, type MentorStep1Draft, type MentorStep2Draft, type MentorStep3Draft, type MentorStep7Draft, type OnboardingAccount } from "@/lib/mentor/onboarding";
import { DOMAINS, EXPERIENCE, STAGES } from "@/lib/mentor/profile";
import { mentorRoutes } from "@/lib/portal/routes";
import { readStored } from "@/lib/storage";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: each step's demo values are used when nothing was typed, plus a placeholder preview PDF.
import { buildDemoPdf } from "@/demo/downloadPdf";
import { DEMO_STEP1, DEMO_STEP2, DEMO_STEP3, DEMO_STEP7, onboardingKey } from "@/demo/mentor/onboardingDemo";
import { MentorWizardFrame } from "./MentorWizardFrame";

const TITLE = "Upload & submit";
const SUBTITLE = "Upload the signed NDA and MoA, check your details, then send everything to AmpliNxt.";
const MAX_MB = 10;

const DOCS = [
  { id: "nda", label: "Signed NDA", icon: "description" },
  { id: "moa", label: "Signed MoA", icon: "gavel" },
] as const;
type DocId = (typeof DOCS)[number]["id"];

const saveStep7 = (data: MentorStep7Draft) => saveOnboardingDraft("step7", data);
const fmtSize = (bytes: number) => (bytes >= 1048576 ? `${Math.round(bytes / 104857.6) / 10} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const blank = (value: unknown) => value == null || String(value).trim() === "";

/** What the earlier steps saved (each falls back to its demo answers, so this page reads correctly even if a step was never opened). */
interface Answers {
  step1: MentorStep1Draft;
  step2: MentorStep2Draft;
  step3: MentorStep3Draft;
  step5: { downloaded: { nda: boolean; moa: boolean }; signed: boolean };
}

interface Problem {
  step: number;
  label: string;
  problems: string[];
}

/** Same rules as each step's Next. The server runs them again on submit (PRODUCTION). */
function checkAll(a: Answers, uploads: MentorStep7Draft): Problem[] {
  const { step1: s1, step2: s2, step3: s3, step5: s5 } = a;
  const bioLength = s2.bio.trim().length;
  const otherOn = s3.domains.includes("other");
  const found = (step: number, label: string, problems: Array<string | false>): Problem => ({ step, label, problems: problems.filter((p): p is string => !!p) });
  return [
    found(1, "Personal details", [blank(s1.fullName) && "Full name is missing", blank(s1.city) && "City is missing", blank(s1.state) && "State is missing", !blank(s1.linkedin) && !/^https:\/\/(www\.)?linkedin\.com\/.+/i.test(s1.linkedin.trim()) && "LinkedIn link is not valid"]),
    found(2, "Professional details", [blank(s2.designation) && "Designation is missing", blank(s2.organisation) && "Organisation is missing", blank(s2.experience) && "Years of experience is missing", bioLength < BIO_MIN && `Short bio is too short (${bioLength} of ${BIO_MIN} characters)`, bioLength > BIO_MAX && `Short bio is over ${BIO_MAX} characters`]),
    found(3, "Expertise", [s3.domains.length === 0 && "Choose at least 1 domain", otherOn && s3.otherDomains.length === 0 && "Add at least 1 other domain", s3.skills.length < 3 && "Add at least 3 skills"]),
    found(4, "NDA & MoA downloaded", [!(s5.downloaded.nda && s5.downloaded.moa) && "Download both documents"]),
    found(5, "Documents signed", [!s5.signed && "Confirm you have signed both documents"]),
    found(6, "Signed copies uploaded", DOCS.map((d) => !uploads[d.id] && `${d.label} is missing`)),
  ];
}

/** "Go to step N" link. Step 6 items scroll to the upload box on this page. */
const GoLink = ({ step }: { step: number }) => (
  <Link href={step === 6 ? "#uploads" : onboardingStepHref(step)} className="text-label-sm text-status-error underline hover:no-underline shrink-0">
    Go to step {step}
  </Link>
);

/** Step 6 of the Mentor onboarding: Upload the signed copies, review, and submit for approval (Mentor PRD M-14). */
export function Step7Form({ account, demoErrors }: { account: OnboardingAccount; demoErrors: boolean }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <MentorWizardFrame step={6} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={false} savedAt={null} bare wide backHref={onboardingStepHref(5)} onNext={() => undefined}>
        <div className="h-96" aria-hidden="true" />
      </MentorWizardFrame>
    );
  }
  return <Step7Editor account={account} demoErrors={demoErrors} />;
}

function Step7Editor({ account, demoErrors }: { account: OnboardingAccount; demoErrors: boolean }) {
  const router = useRouter();
  const [answers] = useState<Answers>(() => {
    const step2 = readStored<MentorStep2Draft>(onboardingKey("step2"), { ...DEMO_STEP2, organisation: account.organisation });
    return {
      step1: readStored<MentorStep1Draft>(onboardingKey("step1"), { ...DEMO_STEP1, fullName: account.fullName }),
      // PROTOTYPE ONLY – remove before release: screen 14a also shows a too-short bio (step 2).
      step2: demoErrors ? { ...step2, bio: "Precast expert." } : step2,
      step3: readStored<MentorStep3Draft>(onboardingKey("step3"), DEMO_STEP3),
      step5: readStored<Answers["step5"]>(onboardingKey("step5"), { downloaded: { nda: true, moa: true }, signed: true }),
    };
  });
  const [uploads, setUploads] = useState<MentorStep7Draft>(() => (demoErrors ? { nda: DEMO_STEP7.nda, moa: null } : readStored<MentorStep7Draft | null>(onboardingKey("step7"), null) ?? DEMO_STEP7));
  // A rejected file per document (screen 14a: a .docx was picked for the MoA).
  const [rejected, setRejected] = useState<Partial<Record<DocId, { name: string; message: string }>>>(() => (demoErrors ? { moa: { name: "moa-scan.docx", message: "File must be a PDF up to 10 MB." } } : {}));
  const [tried, setTried] = useState(demoErrors);
  const [submitting, setSubmitting] = useState(false);
  const files = useRef<Partial<Record<DocId, File>>>({});
  const summary = useRef<HTMLDivElement>(null);
  const { saving, savedAt } = useAutosave(saveStep7, uploads);

  const results = useMemo(() => checkAll(answers, uploads), [answers, uploads]);
  const items = results.flatMap((r) => r.problems.map((text) => ({ step: r.step, text })));
  const attention = items.length;
  const errorSteps = tried ? [...new Set(items.map((i) => i.step))] : undefined;

  // Focus the error summary when it first appears (a failed submit).
  useEffect(() => {
    if (!demoErrors) return;
    summary.current?.focus({ preventScroll: true });
  }, [demoErrors]);

  /** Checks a picked file: PDF only (type or ".pdf" name) and up to 10 MB. The server checks again (type sniffing and a virus scan). */
  function acceptFile(doc: (typeof DOCS)[number], file: File) {
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!isPdf || file.size > MAX_MB * 1048576) {
      setRejected((r) => ({ ...r, [doc.id]: { name: file.name, message: `File must be a PDF up to ${MAX_MB} MB.` } }));
      return;
    }
    setRejected((r) => ({ ...r, [doc.id]: undefined }));
    files.current[doc.id] = file;
    setUploads((u) => ({ ...u, [doc.id]: { name: file.name, size: file.size } }));
  }

  /** Preview: opens the chosen file in a new tab; a demo upload (no real file) shows a placeholder PDF. */
  function preview(doc: (typeof DOCS)[number]) {
    const blob = files.current[doc.id] ?? buildDemoPdf(doc.label, "Demo preview - AECO Collective prototype. No real file is stored."); // PROTOTYPE ONLY – remove before release (fallback)
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async function handleSubmit() {
    setTried(true);
    if (items.length > 0 || Object.values(rejected).some(Boolean)) {
      requestAnimationFrame(() => {
        summary.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        summary.current?.focus({ preventScroll: true });
      });
      return;
    }
    setSubmitting(true);
    await submitOnboarding();
    setTimeout(() => router.push(mentorRoutes.approvalStatus), 800);
  }

  const { step1: s1, step2: s2, step3: s3 } = answers;
  const domains = [...s3.domains.filter((d) => d !== "other").map((d) => (DOMAINS as Record<string, string>)[d] ?? d), ...(s3.domains.includes("other") ? s3.otherDomains : [])];
  const stages = s3.stages.map((s) => (STAGES as Record<string, string>)[s] ?? s);
  const reviewRows: Array<{ step: number; icon: string; title: string; main: string; sub: string }> = [
    { step: 1, icon: "badge", title: "Personal details", main: s1.fullName || "Name missing", sub: [account.phone, account.email, [s1.city, s1.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ") },
    { step: 2, icon: "work", title: "Professional details", main: [s2.designation, s2.organisation].filter(Boolean).join(", ") || "Not filled", sub: [EXPERIENCE[s2.experience] ? `${EXPERIENCE[s2.experience]} experience` : "", s2.bio ? `Bio: ${s2.bio.length} characters` : "No bio"].filter(Boolean).join(" · ") },
    { step: 3, icon: "psychology", title: "Expertise", main: domains.join(", ") || "No domains chosen", sub: [`${s3.skills.length} skills${s3.skills.length ? `: ${s3.skills.join(", ")}` : ""}`, stages.length ? `Stages: ${stages.join(", ")}` : ""].filter(Boolean).join(" · ") },
  ];

  const submitContent: ReactNode = (
    <>
      <span>
        {submitting ? (
          "Submitting…"
        ) : (
          <>
            <span className="sm:hidden">Submit for approval</span>
            <span className="hidden sm:inline">Submit for AmpliNxt approval</span>
          </>
        )}
      </span>
      <Icon name={submitting ? "progress_activity" : "arrow_forward"} size={18} className={submitting ? "animate-spin" : ""} />
    </>
  );

  // Error summary (screen 14a): shown when Submit finds missing items. Each item links to its step.
  const summaryBox =
    tried && items.length > 0 ? (
        <div ref={summary} role="alert" tabIndex={-1} className="p-4 rounded-xl bg-error-container/60 outline-hidden">
          <div className="flex items-center gap-2.5 mb-2">
            <Icon name="error" size={20} filled className="text-status-error shrink-0" />
            <p className="text-label-md text-status-error">{`${items.length} ${items.length === 1 ? "item is" : "items are"} missing. Fix them to submit.`}</p>
          </div>
          <ul className="space-y-1.5 sm:pl-[30px]">
            {items.map((item) => (
              <li key={`${item.step}-${item.text}`} className="flex flex-wrap items-baseline justify-between gap-x-3 text-body-sm">
                <span className="text-on-surface">{item.text}</span>
                <GoLink step={item.step} />
              </li>
            ))}
          </ul>
        </div>
    ) : null;

  return (
    <MentorWizardFrame step={6} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={saving} savedAt={savedAt} bare wide errorSteps={errorSteps} backHref={onboardingStepHref(5)} nextContent={submitContent} nextBusy={submitting} onNext={handleSubmit} above={summaryBox}>
      {/* Uploads + review (8 columns) and the submit checklist (4 columns); stacked on phones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Upload signed copies: one uploader per document */}
          <section id="uploads" className="relative bg-surface-card rounded-xl shadow-sm p-5 sm:p-6 overflow-hidden scroll-mt-40" aria-labelledby="uploads-title">
            <div className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" aria-hidden="true" />
            <h2 id="uploads-title" className="text-title text-text-heading">Upload signed copies</h2>
            <p className="text-body-sm text-text-caption mt-0.5 mb-4">PDF only, up to 10 MB each.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DOCS.map((doc) => (
                <UploadCard key={doc.id} doc={doc} uploaded={uploads[doc.id]} rejected={rejected[doc.id]} onPick={(file) => acceptFile(doc, file)} onPreview={() => preview(doc)} />
              ))}
            </div>
          </section>

          {/* Review your details (steps 1 to 3) with Edit links */}
          <section className="bg-surface-card rounded-xl shadow-sm p-5 sm:p-6" aria-labelledby="review-title">
            <h2 id="review-title" className="text-title text-text-heading">Review your details</h2>
            <p className="text-body-sm text-text-caption mt-0.5 mb-4">This is what AmpliNxt will review. Use Edit to change anything.</p>
            <ul className="space-y-3">
              {reviewRows.map((row) => (
                <li key={row.step} className="p-3.5 sm:p-4 rounded-lg bg-surface-container-low flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="hidden sm:flex w-8 h-8 rounded-full bg-surface-container-high text-primary-container items-center justify-center shrink-0">
                      <Icon name={row.icon} size={18} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-label-sm uppercase tracking-wider text-text-caption">{row.title}</span>
                      </div>
                      <p className="text-label-md text-text-heading mt-0.5 break-words">{row.main}</p>
                      <p className="text-body-sm text-text-caption mt-0.5 break-words">{row.sub}</p>
                    </div>
                  </div>
                  <Link href={onboardingStepHref(row.step)} aria-label={`Edit ${row.title.toLowerCase()}`} className="h-9 px-3 rounded-lg text-label-md text-primary-container hover:bg-white inline-flex items-center gap-1 shrink-0">
                    <Icon name="edit" size={16} />
                    <span>Edit</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Submit checklist: one line per step, live. Problems show "Go to step N". */}
        <aside className="lg:col-span-4 lg:sticky lg:top-40 bg-surface-card rounded-xl shadow-sm p-5 sm:p-6" aria-labelledby="check-title">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 id="check-title" className="text-title text-text-heading">Before you submit</h2>
            <span className={`px-2.5 py-1 rounded-full text-label-sm ${attention ? "bg-error-container text-status-error" : "bg-success-container text-status-success"}`}>{attention ? `${attention} ${attention === 1 ? "item needs" : "items need"} attention` : "All 6 steps complete"}</span>
          </div>
          <ul className="space-y-1">
            {results.map((r) => {
              const ok = r.problems.length === 0;
              return (
                <li key={r.step} className={`rounded-lg px-2 py-1.5 ${ok ? "" : "bg-error-container/30"}`}>
                  <div className="flex items-center gap-2">
                    <Icon name={ok ? "check_circle" : "error"} size={18} filled className={`shrink-0 ${ok ? "text-status-success" : "text-status-error"}`} />
                    <span className={`text-body-md flex-1 min-w-0 ${ok ? "text-on-surface" : "text-status-error font-semibold"}`}>{`${r.step}. ${r.label}`}</span>
                  </div>
                  {!ok && (
                    <div className="pl-[26px] mt-0.5 flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="text-body-sm text-status-error">{r.problems.join("; ")}</span>
                      <GoLink step={r.step} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-4 p-3.5 rounded-lg bg-surface-container-low flex items-start gap-2.5">
            <Icon name="info" size={20} className="text-primary-container shrink-0" />
            <p className="text-body-sm text-on-surface-variant">Submitting sends your profile and signed documents to AmpliNxt for review. You can&apos;t edit them while the review is in progress.</p>
          </div>
        </aside>
      </div>
    </MentorWizardFrame>
  );
}

/** One upload box: empty (Upload PDF), uploaded (name, size, Preview / Replace) or rejected (red, with the reason). */
function UploadCard({ doc, uploaded: up, rejected: err, onPick, onPreview }: { doc: (typeof DOCS)[number]; uploaded: MentorStep7Draft[DocId]; rejected?: { name: string; message: string }; onPick: (file: File) => void; onPreview: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div id={`upload-${doc.id}`} className={`rounded-xl p-4 flex flex-col gap-3 ${err ? "bg-error-container/20 border border-status-error" : "bg-surface-container-low border border-transparent"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3 min-w-0">
          <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${err ? "bg-error-container text-status-error" : up ? "bg-white text-status-error shadow-sm" : "bg-white text-text-caption shadow-sm"}`}>
            <Icon name={err ? "error" : up ? "picture_as_pdf" : doc.icon} size={22} />
          </span>
          <div className="min-w-0">
            <p className={`text-label-md ${err ? "text-status-error" : "text-text-heading"}`}>{doc.label}</p>
            {err ? <p className="text-body-sm text-status-error truncate">{err.name}</p> : up ? <p className="text-body-sm text-text-caption truncate">{`${up.name} · ${fmtSize(up.size)}`}</p> : <p className="text-body-sm text-text-caption">Not uploaded yet</p>}
          </div>
        </div>
        {(err || up) && <span className={`px-2 py-0.5 rounded-full text-label-sm shrink-0 ${err ? "bg-error-container text-status-error" : "bg-success-container text-status-success"}`}>{err ? "Failed" : "Uploaded"}</span>}
      </div>
      {err && (
        <p role="alert" className="p-2 rounded-lg bg-error-container/40 text-body-sm text-status-error font-semibold flex items-center gap-1.5">
          <Icon name="warning" size={16} className="shrink-0" />
          <span>{err.message}</span>
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        {up && !err ? (
          <>
            <ActionButton label="Preview" icon="visibility" className="text-primary-container hover:bg-white" aria={`Preview ${doc.label}`} onClick={onPreview} />
            <ActionButton label="Replace" icon="swap_horiz" className="text-on-surface-variant hover:bg-white" aria={`Replace ${doc.label}`} onClick={() => input.current?.click()} />
          </>
        ) : (
          <ActionButton label="Upload PDF" icon="upload_file" className={err ? "bg-white text-status-error border border-status-error/40 hover:bg-error-container/30" : "bg-white text-primary-container shadow-sm hover:bg-surface-container-high"} aria={`Upload ${doc.label}`} onClick={() => input.current?.click()} />
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}

/** A small text + icon button of an upload box. */
function ActionButton({ label, icon, className, aria, onClick }: { label: string; icon: string; className: string; aria: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={aria} onClick={onClick} className={`h-9 px-3 rounded-lg text-label-md inline-flex items-center gap-1 ${className}`}>
      <Icon name={icon} size={18} />
      <span>{label}</span>
    </button>
  );
}
