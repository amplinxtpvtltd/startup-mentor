"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { EMPTY_STEP5, getAgreementDownloadUrl, newestDraft, saveOnboardingDraft, type AgreementId, type AgreementTemplates, type MentorStep5Draft } from "@/lib/mentor/onboarding";
import { mentorRoutes } from "@/lib/portal/routes";
import { safeStorageUrl } from "@/lib/safeUrl";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
import { MentorWizardFrame } from "./MentorWizardFrame";

/** The two agreements every mentor signs (Mentor PRD M-13). The files and their versions come from the server. */
const DOCS = [
  { id: "nda", title: "Non-Disclosure Agreement (NDA)" },
  { id: "moa", title: "Memorandum of Agreement (MoA)" },
] as const;

const saveStep5 = (data: MentorStep5Draft) => saveOnboardingDraft("step5", data);
const TITLE = "Download & sign";
const SUBTITLE = "Download the NDA and MoA, sign them on paper, then upload the signed copies in the next step.";

/** Steps 4 and 5 of the Mentor onboarding: Download the agreements, then sign them on paper (Mentor PRD M-13). */
export function Step5Form({ serverDraft, templates }: { serverDraft: MentorStep5Draft; templates: AgreementTemplates }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <MentorWizardFrame step={5} title={TITLE} mobileTitle="NDA & MoA" subtitle={SUBTITLE} saving={false} savedAt={null} bare backHref={mentorRoutes.onboardingStep(4)} onNext={() => undefined}>
        <div className="h-96" aria-hidden="true" />
      </MentorWizardFrame>
    );
  }
  return <Step5Editor serverDraft={serverDraft} templates={templates} />;
}

function Step5Editor({ serverDraft, templates }: { serverDraft: MentorStep5Draft; templates: AgreementTemplates }) {
  const router = useRouter();
  const [draft, setDraft] = useState<MentorStep5Draft>(() => newestDraft("step5", serverDraft) ?? EMPTY_STEP5);
  const [leaving, setLeaving] = useState(false);
  const [status, setStatus] = useState<Partial<Record<AgreementId, "loading" | "failed">>>({});
  const [errors, setErrors] = useState({ download: false, signed: false });
  const { saving, savedAt, failed, saveNow } = useAutosave(saveStep5, draft);
  const downloadCard = useRef<HTMLElement>(null);
  const signBox = useRef<HTMLInputElement>(null);

  const allDownloaded = DOCS.every((d) => draft.downloaded[d.id]);
  const downloadedCount = DOCS.filter((d) => draft.downloaded[d.id]).length;
  const errorCount = Number(errors.download) + Number(errors.signed);
  // Step 5 is current until both documents are downloaded, then step 6 (Sign). Errors mark the step they belong to.
  const current = allDownloaded ? 6 : 5;
  const errorSteps = [errors.download ? 5 : 0, errors.signed ? 6 : 0].filter(Boolean);

  /**
   * Download: shows "Downloading…", asks the server for a short-lived signed link, saves the file and marks the row downloaded.
   * If the link cannot be fetched (or the browser blocks the download) the row shows the "failed" state with Retry.
   */
  async function startDownload(doc: (typeof DOCS)[number]) {
    setStatus((s) => ({ ...s, [doc.id]: "loading" }));
    try {
      const url = safeStorageUrl(await getAgreementDownloadUrl(doc.id));
      if (!url) throw new Error("No safe link");
      const link = document.createElement("a");
      link.href = url; // the link itself says "download" and carries the file name
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setStatus((s) => ({ ...s, [doc.id]: undefined }));
      setDraft((d) => ({ ...d, downloaded: { ...d.downloaded, [doc.id]: true } }));
      setErrors((e) => ({ ...e, download: false }));
    } catch {
      setStatus((s) => ({ ...s, [doc.id]: "failed" })); // no link or a blocked download: show the failed state with Retry
    }
  }

  /** Saves, then opens the last step. When saving fails the mentor stays here and sees the warning. */
  async function goNext() {
    setLeaving(true);
    if (await saveNow()) router.push(mentorRoutes.onboardingStep(7));
    else setLeaving(false);
  }

  function handleNext() {
    const found = { download: !allDownloaded, signed: !draft.signed };
    setErrors(found);
    if (!found.download && !found.signed) {
      void goNext();
      return;
    }
    const target = found.download ? downloadCard.current : signBox.current;
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!found.download) signBox.current?.focus();
  }

  return (
    <MentorWizardFrame step={current} title={TITLE} mobileTitle="NDA & MoA" subtitle={SUBTITLE} saving={saving} savedAt={savedAt} failed={failed} saveNow={saveNow} nextBusy={leaving} errorCount={errorCount} errorSteps={errorSteps} bare backHref={mentorRoutes.onboardingStep(4)} onNext={handleNext}>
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
            const template = templates[doc.id]; // null until AmpliNxt has published the document
            return (
              <li key={doc.id} className={`p-3.5 sm:p-4 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${failed ? "bg-error-container/40 border border-status-error/30" : "bg-surface-container-low"}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${failed ? "bg-error-container text-status-error" : "bg-white text-status-error shadow-sm"}`}>
                    <Icon name={failed ? "error" : "picture_as_pdf"} size={24} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-md text-text-heading">{doc.title}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      <span className="text-body-sm text-text-caption">{template ? `Version ${template.version} · PDF` : "AmpliNxt has not added this document yet. Please come back later."}</span>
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
                  disabled={state === "loading" || !template}
                  aria-label={`${failed ? "Retry download: " : "Download "}${doc.title}`}
                  onClick={() => void startDownload(doc)}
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
