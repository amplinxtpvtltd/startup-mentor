"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatDate } from "@/lib/datetime";
import {
  ONBOARDING_DOCS,
  getOnboardingTemplateUrl,
  uploadOnboardingDocument,
  submitOnboarding,
  type OnboardingDocKey,
  type OnboardingProgress,
} from "@/lib/startup/onboarding";
import { UploadBox } from "./UploadBox";

/** Look of one checklist step: dot colours, badge colours, default badge text. */
type StepLook = "done" | "current" | "waiting" | "upcoming";
const LOOK: Record<StepLook, { dot: string; badge: string; text: string }> = {
  done: { dot: "bg-status-success text-white", badge: "bg-status-success/10 text-status-success", text: "Done" },
  current: { dot: "bg-primary-container text-on-primary ring-4 ring-primary-container/15", badge: "bg-surface-container-high text-primary-container", text: "Action needed" },
  waiting: { dot: "bg-warning-container text-status-warning", badge: "bg-warning-container text-status-warning", text: "Pending verification" },
  upcoming: { dot: "bg-surface-container text-text-caption", badge: "bg-surface-container text-text-caption", text: "Not started" },
};

/**
 * The "Onboarding checklist" card (Startup PRD S-11): 4 steps with a progress bar.
 *   1 Download the onboarding documents   2 Sign them   3 Upload the signed copies   4 AmpliNxt verifies
 * Steps 1 and 2 count as done as soon as the startup reaches onboarding (downloading and
 * signing happen offline). Step 3 is the only step the startup acts on in the browser.
 *
 * `stepThreeRef` and `inputs` let the page jump to the upload boxes from the "Re-upload" button.
 */
export function OnboardingChecklist({
  progress,
  doneSteps,
  stepThreeRef,
  inputs,
}: {
  progress: OnboardingProgress;
  /** Steps done out of 4 (also shown in the page header). */
  doneSteps: number;
  stepThreeRef: React.RefObject<HTMLLIElement | null>;
  /** Hidden file inputs by document, so the page can open a picker. */
  inputs: React.RefObject<Partial<Record<OnboardingDocKey, HTMLInputElement | null>>>;
}) {
  const { status, uploads } = progress;
  const locked = status === "pending" || status === "verified"; // no changes after submitting
  const allUploaded = ONBOARDING_DOCS.every((doc) => !!uploads[doc.key]);

  // Preview links for files picked in THIS visit (the real file goes to private storage).
  const [previews, setPreviews] = useState<Partial<Record<OnboardingDocKey, string>>>({});
  const previewsRef = useRef(previews);
  const [uploadError, setUploadError] = useState(false);
  // Shown when a download, upload or submit fails on the server (or is not connected yet).
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const boxes = useRef<Partial<Record<OnboardingDocKey, HTMLDivElement | null>>>({});
  const router = useRouter();

  /** Download: ask the server for a short-lived link to the blank template and open it in a new tab. */
  async function handleDownload(key: OnboardingDocKey) {
    setActionError("");
    try {
      const url = await getOnboardingTemplateUrl(key);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      setActionError("Could not download the document. Please try again.");
    }
  }

  /** A file passed the checks: keep a preview link, save it, then reload the page data to show the saved progress. */
  async function handleFile(key: OnboardingDocKey, file: File) {
    const old = previewsRef.current[key];
    if (old) URL.revokeObjectURL(old); // free the memory of the previous preview
    previewsRef.current = { ...previewsRef.current, [key]: URL.createObjectURL(file) };
    setPreviews(previewsRef.current);
    setUploadError(false);
    setActionError("");
    try {
      await uploadOnboardingDocument(key, { name: file.name, size: file.size });
      router.refresh();
    } catch {
      setActionError("Could not save the file. Please try again.");
    }
  }

  /** Submit: both copies must be uploaded first; then the server marks them "pending" and the page reloads its data. */
  async function handleSubmit() {
    if (!allUploaded) {
      setUploadError(true);
      const firstEmpty = ONBOARDING_DOCS.find((doc) => !uploads[doc.key]);
      if (firstEmpty) boxes.current[firstEmpty.key]?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true);
    setActionError("");
    try {
      await submitOnboarding();
      router.refresh();
    } catch {
      setActionError("Could not submit your documents. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // What each step looks like for the current status.
  const looks: Record<"one" | "two" | "three" | "four", [StepLook, string | null]> = {
    one: ["done", null],
    two: ["done", null],
    three: [locked ? "done" : "current", status === "rejected" ? "Re-upload needed" : null],
    four: [status === "verified" ? "done" : status === "pending" ? "waiting" : "upcoming", null],
  };

  return (
    <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm overflow-hidden" aria-labelledby="checklist-h">
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
          <div>
            <h2 id="checklist-h" className="text-headline-sm text-text-heading">
              Onboarding checklist
            </h2>
            <p className="text-body-md text-text-caption mt-0.5">Complete all 4 steps to unlock Boot Camp, Mentors and Investor Connect.</p>
          </div>
          {/* Progress bar: share of the 4 steps that are done */}
          <div className="sm:w-56 shrink-0">
            <div className="flex justify-between text-body-sm mb-1">
              <span className="text-text-caption">Progress</span>
              <span className="text-primary-container font-semibold">{doneSteps} of 4 done</span>
            </div>
            <div role="progressbar" aria-label="Onboarding progress" aria-valuemin={0} aria-valuemax={4} aria-valuenow={doneSteps} className="h-2 rounded-full bg-surface-container-high overflow-hidden">
              <div className="h-full rounded-full bg-linear-to-r from-gradient-start to-gradient-end transition-all" style={{ width: `${(doneSteps / 4) * 100}%` }} />
            </div>
          </div>
        </div>

        <ol className="flex flex-col">
          {/* STEP 1: Download onboarding documents */}
          <Step n={1} look={looks.one} withLine>
            <p className="text-body-md text-text-caption mt-1">Read the agreement and terms with your co-founders.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
              {ONBOARDING_DOCS.map((doc) => (
                <div key={doc.key} className="flex items-center gap-3 p-3 rounded-xl bg-surface-container-low">
                  <span className="w-10 h-10 rounded-lg bg-error-container text-status-error flex items-center justify-center shrink-0">
                    <Icon name="picture_as_pdf" size={22} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-label-md text-text-heading truncate">{doc.title}.pdf</span>
                    <span className="block text-body-sm text-text-caption truncate">{doc.note}</span>
                  </span>
                  {/* Opens the blank template AmpliNxt uploaded (private storage, short-lived link). */}
                  <button
                    type="button"
                    aria-label={`Download ${doc.title}`}
                    onClick={() => void handleDownload(doc.key)}
                    className="w-10 h-10 rounded-lg text-primary-container hover:bg-surface-card flex items-center justify-center shrink-0"
                  >
                    <Icon name="download" size={20} />
                  </button>
                </div>
              ))}
            </div>
          </Step>

          {/* STEP 2: Sign the documents */}
          <Step n={2} look={looks.two} withLine>
            <div className="mt-2 p-3 rounded-lg bg-surface-container-low flex items-start gap-2.5">
              <Icon name="draw" size={20} className="text-primary-container shrink-0" />
              <p className="text-body-sm text-on-surface-variant">
                Sign and stamp every page, including the last page. Then scan or save each signed and stamped document as one clear PDF.
              </p>
            </div>
          </Step>

          {/* STEP 3: Upload signed copies */}
          <Step n={3} look={looks.three} withLine liRef={stepThreeRef}>
            <p className="text-body-md text-text-caption mt-1">PDF only, up to 20 MB each.</p>
            {status === "rejected" && (
              <div role="alert" className="mt-3 p-3 rounded-lg bg-error-container/50 flex items-start gap-2.5">
                <Icon name="error" size={20} className="text-status-error shrink-0" />
                <div className="min-w-0">
                  <p className="text-label-md text-status-error">AmpliNxt asked you to re-upload</p>
                  <p className="text-body-sm text-on-surface-variant mt-0.5">{progress.rejectReason}</p>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-3">
              {ONBOARDING_DOCS.map((doc) => (
                <UploadBox
                  key={doc.key}
                  title={doc.title}
                  inputId={`file-${doc.key}`}
                  upload={uploads[doc.key]}
                  previewUrl={previews[doc.key]}
                  locked={locked}
                  onFile={(file) => void handleFile(doc.key, file)}
                  inputRef={(element) => {
                    inputs.current[doc.key] = element;
                  }}
                  rootRef={(element) => {
                    boxes.current[doc.key] = element;
                  }}
                />
              ))}
            </div>
            {uploadError && (
              <p role="alert" className="text-body-sm text-status-error mt-2">
                Upload both signed documents before submitting.
              </p>
            )}
          </Step>

          {/* STEP 4: AmpliNxt verification */}
          <Step n={4} look={looks.four}>
            <p className="text-body-md text-text-caption mt-1">
              {status === "verified"
                ? "Verified. Full access is unlocked."
                : status === "pending"
                  ? `Submitted on ${progress.submittedAt ? formatDate(progress.submittedAt) : "—"}. You will get an email when AmpliNxt has checked your documents.`
                  : "After you submit, AmpliNxt checks your signed documents and emails you."}
            </p>
          </Step>
        </ol>

        {/* Server error from a download, upload or submit. Plain text only (no HTML from the server). */}
        {actionError && (
          <p role="alert" className="mt-4 flex items-start gap-2 p-3 rounded-lg bg-error-container/50 text-body-sm text-status-error">
            <Icon name="error" size={18} className="shrink-0" />
            {actionError}
          </p>
        )}
      </div>

      {/* Action bar: Submit (hidden once submitted) */}
      {!locked && (
        <div className="px-4 sm:px-6 lg:px-8 py-4 bg-surface-container-low/60 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-body-sm text-text-caption flex items-center gap-1.5">
            <Icon name="cloud_done" size={16} />
            Your uploads are saved as you go.
          </p>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={busy}
            className="h-11 px-6 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
          >
            <span>Submit for verification</span>
            <Icon name="arrow_forward" size={18} />
          </button>
        </div>
      )}
    </section>
  );
}

/** One numbered row of the checklist: dot, optional line to the next step, heading with badge, then the step's content. */
function Step({
  n,
  look,
  withLine = false,
  liRef,
  children,
}: {
  n: number;
  look: [StepLook, string | null];
  withLine?: boolean;
  liRef?: React.RefObject<HTMLLIElement | null>;
  children: ReactNode;
}) {
  const [state, badgeText] = look;
  const titles = ["Download onboarding documents", "Sign the documents", "Upload signed copies", "AmpliNxt verification"];
  const style = LOOK[state];
  return (
    <li ref={liRef} aria-current={state === "current" ? "step" : undefined} className={`relative flex gap-3 sm:gap-5 ${withLine ? "pb-8" : ""}`}>
      {withLine && <span aria-hidden="true" className={`absolute left-4 top-10 bottom-0 w-0.5 ${state === "done" ? "bg-status-success" : "bg-border-subtle"}`} />}
      <span aria-hidden="true" className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${style.dot}`}>
        {state === "done" ? <Icon name="check" size={18} /> : state === "waiting" ? <Icon name="hourglass_top" size={18} /> : <span className="text-label-md">{n}</span>}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-title text-text-heading">
            <span className="text-label-sm text-text-caption mr-1.5">STEP {n}</span>
            {titles[n - 1]}
          </h3>
          <span className={`px-2.5 py-0.5 rounded-full text-label-sm ${style.badge}`}>{badgeText ?? style.text}</span>
        </div>
        {children}
      </div>
    </li>
  );
}
