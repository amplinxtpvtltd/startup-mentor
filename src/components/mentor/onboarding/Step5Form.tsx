"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { saveOnboardingDraft } from "@/lib/mentor/onboarding";
import { mentorRoutes } from "@/lib/portal/routes";
import { readStored } from "@/lib/storage";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: prefilled state, the browser-kept draft and a placeholder PDF.
import { buildDemoPdf } from "@/demo/downloadPdf";
import { onboardingKey } from "@/demo/mentor/onboardingDemo";
import { MentorWizardFrame } from "./MentorWizardFrame";

/** The two agreements every mentor signs (Mentor PRD M-13). PRODUCTION: title, version and download link come from the server (admin-managed templates). */
const DOCS = [
  { id: "nda", title: "Non-Disclosure Agreement (NDA)", version: "v1.0", file: "aeco-mentor-nda-v1.0.pdf" },
  { id: "moa", title: "Memorandum of Agreement (MoA)", version: "v1.0", file: "aeco-mentor-moa-v1.0.pdf" },
] as const;
type DocId = (typeof DOCS)[number]["id"];

interface Step5Draft {
  downloaded: Record<DocId, boolean>;
  signed: boolean;
}

/** PROTOTYPE ONLY – remove before release: the demo starts as on screen 13 (both downloaded, box ticked). */
const DEMO_STEP5: Step5Draft = { downloaded: { nda: true, moa: true }, signed: true };

const saveStep5 = (data: Step5Draft) => saveOnboardingDraft("step5", data);
const TITLE = "Download & sign";
const SUBTITLE = "Download the NDA and MoA, sign them on paper, then upload the signed copies in the next step.";

/** Steps 4 and 5 of the Mentor onboarding: Download the agreements, then sign them on paper (Mentor PRD M-13). */
export function Step5Form({ demoErrors }: { demoErrors: boolean }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <MentorWizardFrame step={4} title={TITLE} mobileTitle="NDA & MoA" subtitle={SUBTITLE} saving={false} savedAt={null} bare backHref={mentorRoutes.onboardingStep(3)} onNext={() => undefined}>
        <div className="h-96" aria-hidden="true" />
      </MentorWizardFrame>
    );
  }
  return <Step5Editor demoErrors={demoErrors} />;
}

function Step5Editor({ demoErrors }: { demoErrors: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Step5Draft>(() => {
    // PROTOTYPE ONLY – remove before release: ?demo=errors shows screen 13a (NDA downloaded, MoA failed, box not ticked).
    if (demoErrors) return { downloaded: { nda: true, moa: false }, signed: false };
    return readStored<Step5Draft | null>(onboardingKey("step5"), null) ?? DEMO_STEP5;
  });
  const [status, setStatus] = useState<Partial<Record<DocId, "loading" | "failed">>>(() => (demoErrors ? { moa: "failed" } : {}));
  const [errors, setErrors] = useState({ download: false, signed: false });
  const { saving, savedAt } = useAutosave(saveStep5, draft);
  const downloadCard = useRef<HTMLElement>(null);
  const signBox = useRef<HTMLInputElement>(null);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const allDownloaded = DOCS.every((d) => draft.downloaded[d.id]);
  const downloadedCount = DOCS.filter((d) => draft.downloaded[d.id]).length;
  const errorCount = Number(errors.download) + Number(errors.signed);
  // Step 4 is current until both documents are downloaded, then step 5 (Sign). Errors mark the step they belong to.
  const current = allDownloaded ? 5 : 4;
  const errorSteps = [errors.download ? 4 : 0, errors.signed ? 5 : 0].filter(Boolean);

  /**
   * Download: a short "Downloading…" state, then saves the file and marks the row downloaded.
   * PROTOTYPE ONLY – remove before release: the file is a one-page placeholder PDF built in the browser.
   * PRODUCTION: fetch the short-lived signed link from the server; on a network error show the "failed" state.
   */
  function startDownload(doc: (typeof DOCS)[number]) {
    setStatus((s) => ({ ...s, [doc.id]: "loading" }));
    timers.current.push(
      setTimeout(() => {
        try {
          const url = URL.createObjectURL(buildDemoPdf(doc.title, "Demo document - AECO Collective mentor onboarding prototype. Not a real agreement."));
          const link = document.createElement("a");
          link.href = url;
          link.download = doc.file;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          setStatus((s) => ({ ...s, [doc.id]: undefined }));
          setDraft((d) => ({ ...d, downloaded: { ...d.downloaded, [doc.id]: true } }));
          setErrors((e) => ({ ...e, download: false }));
        } catch {
          setStatus((s) => ({ ...s, [doc.id]: "failed" })); // the browser blocked the download: show the failed state with Retry
        }
      }, 600),
    );
  }

  function handleNext() {
    const found = { download: !allDownloaded, signed: !draft.signed };
    setErrors(found);
    if (!found.download && !found.signed) {
      router.push(mentorRoutes.onboardingStep(7));
      return;
    }
    const target = found.download ? downloadCard.current : signBox.current;
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!found.download) signBox.current?.focus();
  }

  return (
    <MentorWizardFrame step={current} title={TITLE} mobileTitle="NDA & MoA" subtitle={SUBTITLE} saving={saving} savedAt={savedAt} errorCount={errorCount} errorSteps={errorSteps} bare backHref={mentorRoutes.onboardingStep(3)} onNext={handleNext}>
      {/* Step 5: Download your documents */}
      <section ref={downloadCard} id="download" className="relative bg-surface-card rounded-xl shadow-sm p-5 sm:p-6 overflow-hidden scroll-mt-40" aria-labelledby="download-title">
        <div className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3 mb-1">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-surface-container-low text-primary-container text-label-md flex items-center justify-center" aria-hidden="true">5</span>
            <h2 id="download-title" className="text-title text-text-heading">Download your documents</h2>
          </div>
          <span className={`text-body-sm font-semibold ${downloadedCount === DOCS.length ? "text-status-success" : "text-text-caption"}`} aria-live="polite">{`${downloadedCount} of ${DOCS.length} downloaded`}</span>
        </div>
        <p className="text-body-sm text-text-caption mb-4 sm:pl-[38px]">Standard AmpliNxt mentor agreements, the same for every mentor.</p>
        <ul className="space-y-3">
          {DOCS.map((doc) => {
            const state = status[doc.id];
            const failed = state === "failed";
            const done = draft.downloaded[doc.id];
            return (
              <li key={doc.id} className={`p-3.5 sm:p-4 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${failed ? "bg-error-container/40 border border-status-error/30" : "bg-surface-container-low"}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${failed ? "bg-error-container text-status-error" : "bg-white text-status-error shadow-sm"}`}>
                    <Icon name={failed ? "error" : "picture_as_pdf"} size={24} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-md text-text-heading">{doc.title}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      <span className="text-body-sm text-text-caption">{`${doc.version} · PDF`}</span>
                      {failed ? (
                        <span role="alert" className="inline-flex items-center gap-1 text-body-sm text-status-error font-semibold">
                          <Icon name="error" size={14} filled />
                          <span>Download failed. Check your connection and try again.</span>
                        </span>
                      ) : (
                        done && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-container text-status-success text-label-sm">
                            <Icon name="check_circle" size={14} filled />
                            <span>Downloaded</span>
                          </span>
                        )
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={state === "loading"}
                  aria-label={`${failed ? "Retry download: " : "Download "}${doc.title}`}
                  onClick={() => startDownload(doc)}
                  className={`h-10 px-4 rounded-lg text-label-md inline-flex items-center justify-center gap-1.5 shrink-0 shadow-sm transition-colors disabled:opacity-60 ${failed ? "bg-white text-status-error border border-status-error/30 hover:bg-error-container/40" : "bg-white text-primary-container hover:bg-surface-container-high"}`}
                >
                  {state === "loading" ? (
                    <>
                      <Icon name="progress_activity" size={18} className="animate-spin" />
                      <span>Downloading…</span>
                    </>
                  ) : failed ? (
                    <>
                      <Icon name="refresh" size={18} />
                      <span>Retry</span>
                    </>
                  ) : (
                    <>
                      <Icon name="download" size={18} />
                      <span>{done ? "Download again" : "Download PDF"}</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {errors.download && (
          <p className="text-body-sm text-status-error mt-3 flex items-center gap-1">
            <Icon name="error" size={15} filled />
            Download both documents before you continue.
          </p>
        )}
      </section>

      {/* Step 6: Sign the documents (on paper; no e-signing in v1) */}
      <section id="sign" className="bg-surface-card rounded-xl shadow-sm p-5 sm:p-6 scroll-mt-40" aria-labelledby="sign-title">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="w-7 h-7 rounded-lg bg-primary-container text-on-primary text-label-md flex items-center justify-center" aria-hidden="true">6</span>
          <h2 id="sign-title" className="text-title text-text-heading">Sign the documents</h2>
        </div>
        <ol className="space-y-3 mb-5">
          {[
            ["Print both documents.", "A4 paper. Make sure every page is clear and readable."],
            ["Sign every page.", "Use the same signature on each page of both documents."],
            ["Scan or take a clear photo and save as PDF.", "One PDF per document, up to 10 MB each. All pages and signatures must be visible."],
          ].map(([heading, text], index) => (
            <li key={heading} className="flex items-start gap-3 p-3.5 rounded-lg bg-surface-container-low">
              <span className="w-7 h-7 rounded-full bg-primary-container text-on-primary text-label-md flex items-center justify-center shrink-0" aria-hidden="true">{index + 1}</span>
              <div>
                <p className="text-label-md text-text-heading">{heading}</p>
                <p className="text-body-sm text-text-caption mt-0.5">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        {/* Confirmation box (required to continue) */}
        <label
          aria-invalid={errors.signed ? true : undefined}
          className={`flex items-start gap-3 p-4 rounded-xl border bg-surface-container-low/60 cursor-pointer select-none ${errors.signed ? "border-status-error shadow-[0_0_0_1px_#DC2626] bg-error-container/25!" : "border-border-subtle"}`}
        >
          <input
            ref={signBox}
            id="signed"
            type="checkbox"
            checked={draft.signed}
            aria-invalid={errors.signed ? true : undefined}
            aria-describedby="signed-hint signed-error"
            onChange={(e) => {
              setDraft((d) => ({ ...d, signed: e.target.checked }));
              if (e.target.checked) setErrors((x) => ({ ...x, signed: false }));
            }}
            className="mt-0.5 w-5 h-5 rounded accent-[#0d468d] cursor-pointer shrink-0"
          />
          <span>
            <span className="block text-label-md text-text-heading">I have signed both documents</span>
            <span id="signed-hint" className="block text-body-sm text-text-caption mt-0.5">You will upload the signed copies in the next step.</span>
            {errors.signed && (
              <span id="signed-error" className="text-body-sm text-status-error mt-1.5 flex items-center gap-1">
                <Icon name="error" size={15} filled />
                Tick this box once you have signed both documents.
              </span>
            )}
          </span>
        </label>
      </section>
    </MentorWizardFrame>
  );
}
