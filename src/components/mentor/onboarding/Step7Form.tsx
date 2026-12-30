"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { finishButton } from "@/components/motion/buttonTick";
import { announceMoment } from "@/components/motion/moments";
import { Icon } from "@/components/ui/Icon";
import { currentTime } from "@/lib/datetime";
import { BIO_MAX, BIO_MIN, getSignedCopyUrl, newestDraft, onboardingStepHref, submitOnboarding, uploadSignedCopy, type MentorStep7Draft, type OnboardingAccount, type OnboardingAnswers } from "@/lib/mentor/onboarding";
import { DAYS, DOMAINS, EXPERIENCE, isLinkedIn, modelOf, STAGES } from "@/lib/mentor/profile";
import { mentorRoutes } from "@/lib/portal/routes";
import { safeStorageUrl } from "@/lib/safeUrl";
import { useMounted } from "@/lib/useMounted";
import { isValidPhone } from "@/lib/validation";
import { MentorWizardFrame } from "./MentorWizardFrame";

const TITLE = "Upload & submit";
const SUBTITLE = "Upload the signed NDA and MoA, check your details, then send everything to AmpliNxt.";
const MAX_MB = 10;

const DOCS = [
  { id: "nda", label: "Signed NDA", icon: "description" },
  { id: "moa", label: "Signed MoA", icon: "gavel" },
] as const;
type DocId = (typeof DOCS)[number]["id"];

const fmtSize = (bytes: number) => (bytes >= 1048576 ? `${Math.round(bytes / 104857.6) / 10} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const blank = (value: unknown) => value == null || String(value).trim() === "";

/** What the earlier steps saved (sent by the server). */
type Answers = Pick<OnboardingAnswers, "step1" | "step2" | "step3" | "step4" | "step5">;

interface Problem {
  step: number;
  label: string;
  problems: string[];
}

/** Same rules as each step's Next. The database runs them again on submit. */
function checkAll(a: Answers, uploads: MentorStep7Draft, hasPhone: boolean): Problem[] {
  const { step1: s1, step2: s2, step3: s3, step4: s4, step5: s5 } = a;
  const bioLength = s2.bio.trim().length;
  const otherOn = s3.domains.includes("other");
  const found = (step: number, label: string, problems: Array<string | false>): Problem => ({ step, label, problems: problems.filter((p): p is string => !!p) });
  return [
    found(1, "Personal details", [blank(s1.fullName) && "Full name is missing", blank(s1.city) && "City is missing", blank(s1.state) && "State is missing", !blank(s1.linkedin) && !isLinkedIn(s1.linkedin.trim()) && "LinkedIn link is not valid", !hasPhone && !isValidPhone(s1.phoneCountry, s1.phone) && "Phone number is missing"]),
    found(2, "Professional details", [blank(s2.designation) && "Designation is missing", blank(s2.organisation) && "Organisation is missing", blank(s2.experience) && "Years of experience is missing", bioLength < BIO_MIN && `Short bio is too short (${bioLength} of ${BIO_MIN} characters)`, bioLength > BIO_MAX && `Short bio is over ${BIO_MAX} characters`]),
    found(3, "Expertise", [s3.domains.length === 0 && "Choose at least 1 domain", otherOn && s3.otherDomains.length === 0 && "Add at least 1 other domain", s3.skills.length < 3 && "Add at least 3 skills"]),
    found(4, "Engagement model", [modelOf(s4.model).note && blank(s4.note) && modelOf(s4.model).error.replace(/\.$/, ""), s4.days.length === 0 && "Choose at least 1 day"]),
    found(5, "NDA & MoA downloaded", [!(s5.downloaded.nda && s5.downloaded.moa) && "Download both documents"]),
    found(6, "Documents signed", [!s5.signed && "Confirm you have signed both documents"]),
    found(7, "Signed copies uploaded", DOCS.map((d) => !uploads[d.id] && `${d.label} is missing`)),
  ];
}

/** "Go to step N" link. Step 7 items scroll to the upload box on this page. */
const GoLink = ({ step }: { step: number }) => (
  <Link href={step === 7 ? "#uploads" : onboardingStepHref(step)} className="text-label-sm text-status-error underline hover:no-underline shrink-0">
    Go to step {step}
  </Link>
);

/** Step 7 of the Mentor onboarding: Upload the signed copies, review, and submit for approval (Mentor PRD M-14). */
export function Step7Form({ account, answers }: { account: OnboardingAccount; answers: OnboardingAnswers }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <MentorWizardFrame step={7} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={false} savedAt={null} bare wide backHref={onboardingStepHref(6)} onNext={() => undefined}>
        <div className="h-96" aria-hidden="true" />
      </MentorWizardFrame>
    );
  }
  return <Step7Editor account={account} answers={answers} />;
}

function Step7Editor({ account, answers: fromServer }: { account: OnboardingAccount; answers: OnboardingAnswers }) {
  const router = useRouter();
  // The answers of steps 1 to 6, with anything saved since the server sent them.
  const [answers] = useState<OnboardingAnswers>(() => ({
    ...fromServer,
    step1: newestDraft("step1", fromServer.step1),
    step2: newestDraft("step2", fromServer.step2),
    step3: newestDraft("step3", fromServer.step3),
    step4: newestDraft("step4", fromServer.step4),
    step5: newestDraft("step5", fromServer.step5),
  }));
  // The uploads start from what the server has; a newly picked file replaces its entry.
  const [uploads, setUploads] = useState<MentorStep7Draft>(answers.step7);
  // A rejected file per document (for example a .docx picked instead of a PDF).
  const [rejected, setRejected] = useState<Partial<Record<DocId, { name: string; message: string }>>>({});
  // Which document's preview could not be opened, and why the last submit failed.
  const [previewFailed, setPreviewFailed] = useState<DocId | null>(null);
  const [submitProblem, setSubmitProblem] = useState<string | null>(null);
  // Files on their way to storage right now, and when the last one arrived.
  const [uploading, setUploading] = useState<Partial<Record<DocId, boolean>>>({});
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [tried, setTried] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const files = useRef<Partial<Record<DocId, File>>>({});
  const summary = useRef<HTMLDivElement>(null);
  const busy = Object.values(uploading).some(Boolean);

  const results = useMemo(() => checkAll(answers, uploads, account.phone !== ""), [answers, uploads, account.phone]);
  const items = results.flatMap((r) => r.problems.map((text) => ({ step: r.step, text })));
  const attention = items.length;
  const errorSteps = tried ? [...new Set(items.map((i) => i.step))] : undefined;

  /** Checks a picked file (PDF, up to 10 MB; the storage and the database check it again) and uploads it at once. */
  async function acceptFile(doc: (typeof DOCS)[number], file: File) {
    const isPdf = file.type === "application/pdf" || (file.type === "" && /\.pdf$/i.test(file.name));
    if (!isPdf || file.size === 0 || file.size > MAX_MB * 1048576) {
      setRejected((r) => ({ ...r, [doc.id]: { name: file.name, message: `File must be a PDF up to ${MAX_MB} MB.` } }));
      return;
    }
    setRejected((r) => ({ ...r, [doc.id]: undefined }));
    setUploading((u) => ({ ...u, [doc.id]: true }));
    try {
      await uploadSignedCopy(doc.id, file);
      files.current[doc.id] = file;
      setUploads((u) => ({ ...u, [doc.id]: { name: file.name, size: file.size } }));
      setSavedAt(currentTime());
    } catch {
      setRejected((r) => ({ ...r, [doc.id]: { name: file.name, message: "Upload failed. Check your connection and try again." } }));
    } finally {
      setUploading((u) => ({ ...u, [doc.id]: false }));
    }
  }

  /** Preview: opens a file picked in this session from the browser, or an uploaded one through a short-lived signed link. */
  async function preview(doc: (typeof DOCS)[number]) {
    setPreviewFailed(null);
    const local = files.current[doc.id];
    if (local) {
      const url = URL.createObjectURL(local);
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return;
    }
    // The tab is opened in the click itself; browsers block a tab that opens after waiting for the server.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const url = safeStorageUrl(await getSignedCopyUrl(doc.id));
      if (!url || !tab) throw new Error("No safe link or tab");
      tab.location.replace(url);
    } catch {
      tab?.close();
      setPreviewFailed(doc.id); // say so under the document instead of failing silently
    }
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
    setSubmitProblem(null);
    try {
      const problem = await submitOnboarding();
      if (!problem) {
        await finishButton();
        announceMoment("submitted"); // the status page opens with the "Onboarding submitted" scene
        return router.push(mentorRoutes.approvalStatus);
      }
      setSubmitProblem(problem);
      setSubmitting(false);
    } catch {
      // The server did not accept it: stay on this page and show a message with the button ready to try again.
      setSubmitProblem("Couldn't submit your onboarding. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  const { step1: s1, step2: s2, step3: s3, step4: s4 } = answers;
  const days = DAYS.filter((d) => s4.days.includes(d.id)).map((d) => d.label);
  const model = modelOf(s4.model);
  const domains = [...s3.domains.filter((d) => d !== "other").map((d) => (DOMAINS as Record<string, string>)[d] ?? d), ...(s3.domains.includes("other") ? s3.otherDomains : [])];
  const stages = s3.stages.map((s) => (STAGES as Record<string, string>)[s] ?? s);
  const reviewRows: Array<{ step: number; icon: string; title: string; main: string; sub: string }> = [
    { step: 1, icon: "badge", title: "Personal details", main: s1.fullName || "Name missing", sub: [account.phone || [s1.phoneCountry, s1.phone].filter(() => s1.phone).join(" "), account.email, [s1.city, s1.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ") },
    { step: 2, icon: "work", title: "Professional details", main: [s2.designation, s2.organisation].filter(Boolean).join(", ") || "Not filled", sub: [EXPERIENCE[s2.experience] ? `${EXPERIENCE[s2.experience]} experience` : "", s2.bio ? `Bio: ${s2.bio.length} characters` : "No bio"].filter(Boolean).join(" · ") },
    { step: 3, icon: "psychology", title: "Expertise", main: domains.join(", ") || "No domains chosen", sub: [`${s3.skills.length} skills${s3.skills.length ? `: ${s3.skills.join(", ")}` : ""}`, stages.length ? `Stages: ${stages.join(", ")}` : ""].filter(Boolean).join(" · ") },
    { step: 4, icon: "handshake", title: "Engagement", main: model.label, sub: [days.join(", ") || "No days chosen", model.note ? s4.note : ""].filter(Boolean).join(" · ") },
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

  // Shown when the server did not accept the submit.
  const submitError = submitProblem ? (
    <div role="alert" className="p-4 rounded-xl bg-error-container/60 flex items-center gap-2.5">
      <Icon name="error" size={20} filled className="text-status-error shrink-0" />
      <p className="text-label-md text-status-error">{submitProblem}</p>
    </div>
  ) : null;

  return (
    <MentorWizardFrame step={7} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={busy} savedAt={savedAt} bare wide errorSteps={errorSteps} backHref={onboardingStepHref(6)} nextContent={submitContent} nextBusy={submitting || busy} onNext={handleSubmit} above={<>{summaryBox}{submitError}</>}>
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
                <UploadCard key={doc.id} doc={doc} uploaded={uploads[doc.id]} rejected={rejected[doc.id]} uploading={uploading[doc.id] === true} onPick={(file) => void acceptFile(doc, file)} onPreview={() => void preview(doc)} previewFailed={previewFailed === doc.id} />
              ))}
            </div>
          </section>

          {/* Review your details (steps 1 to 4) with Edit links */}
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
            <span className={`px-2.5 py-1 rounded-full text-label-sm ${attention ? "bg-error-container text-status-error" : "bg-success-container text-status-success"}`}>{attention ? `${attention} ${attention === 1 ? "item needs" : "items need"} attention` : "All 7 steps complete"}</span>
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
function UploadCard({ doc, uploaded: up, rejected: err, uploading, onPick, onPreview, previewFailed }: { doc: (typeof DOCS)[number]; uploaded: MentorStep7Draft[DocId]; rejected?: { name: string; message: string }; uploading: boolean; onPick: (file: File) => void; onPreview: () => void; previewFailed: boolean }) {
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
      {previewFailed && (
        <p role="alert" className="text-body-sm text-status-error flex items-center gap-1.5">
          <Icon name="error" size={16} className="shrink-0" />
          <span>Couldn&apos;t open the file. Try again.</span>
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        {uploading ? (
          <span role="status" className="h-9 px-3 text-label-md text-text-caption inline-flex items-center gap-1.5">
            <Icon name="progress_activity" size={18} className="animate-spin" />
            Uploading…
          </span>
        ) : up && !err ? (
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
