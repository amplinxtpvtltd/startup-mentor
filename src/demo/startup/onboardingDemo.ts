/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake onboarding progress for the Startup portal, ported from code/startup/onboarding.html.
 * The demo keeps the progress in browser storage (key "aeco.onboarding"); production keeps it on the server.
 *
 * It also lets a reviewer play AmpliNxt's part: approve or reject the submitted
 * documents. In production an admin does that in the Superadmin panel.
 */
import type { OnboardingData, OnboardingDocKey, OnboardingProgress, UploadedDoc } from "@/lib/startup/onboarding";
import { readStored, writeStored } from "@/lib/storage";
import { buildStartupDemoDates, ONBOARDING_KEY } from "./demoState";

/** Starting point of the demo: the agreement is uploaded, the terms are still to upload. */
export const DEMO_ONBOARDING_IN_PROGRESS: OnboardingProgress = {
  status: "in-progress",
  uploads: { agreement: { name: "buildmatrix-signed-program-agreement.pdf", size: 2.8 * 1024 * 1024 }, terms: null },
};

/** What a startup that is already ONBOARDED shows when this browser saved nothing. */
export const DEMO_ONBOARDING_VERIFIED: OnboardingProgress = {
  status: "verified",
  uploads: {
    agreement: { name: "buildmatrix-signed-program-agreement.pdf", size: 2.8 * 1024 * 1024 },
    terms: { name: "buildmatrix-signed-terms.pdf", size: 1.9 * 1024 * 1024 },
  },
};

/** One-time flag (kept for the tab only) so the confetti plays right after a demo approval. */
export const CELEBRATE_KEY = "aeco.onboarding.celebrate";

/** The data the Onboarding page loads. */
export function demoGetOnboarding(now: number): OnboardingData {
  return { preparedAt: now, refId: buildStartupDemoDates(now, null).refId, progress: DEMO_ONBOARDING_IN_PROGRESS };
}

/** Current saved progress of this browser, or the demo starting point. */
function current(): OnboardingProgress {
  const saved = readStored<OnboardingProgress | null>(ONBOARDING_KEY, null);
  return { ...(saved ?? DEMO_ONBOARDING_IN_PROGRESS), uploads: { ...(saved ?? DEMO_ONBOARDING_IN_PROGRESS).uploads } };
}

/** Saves one signed copy. A rejected set goes back to "in progress" once both copies are there again. */
export function demoUploadDocument(key: OnboardingDocKey, file: UploadedDoc): void {
  const progress = current();
  progress.uploads[key] = file;
  const complete = progress.uploads.agreement && progress.uploads.terms;
  if (progress.status === "rejected" && complete) progress.status = "in-progress";
  writeStored(ONBOARDING_KEY, progress);
}

/** Marks the documents as submitted. */
export function demoSubmitOnboarding(now: number): void {
  writeStored(ONBOARDING_KEY, { ...current(), status: "pending", submittedAt: now, rejectReason: "" });
}

/** Plays AmpliNxt approving the documents. The access state becomes ONBOARDED, which opens the other sections. */
export function demoApprove(): void {
  writeStored(ONBOARDING_KEY, { ...current(), status: "verified" });
  try {
    sessionStorage.setItem(CELEBRATE_KEY, "1");
  } catch {
    /* storage blocked: skip the confetti */
  }
}

/** Plays AmpliNxt rejecting the terms document with a reason. The rejected document must be uploaded again. */
export function demoReject(): void {
  const progress = current();
  progress.status = "rejected";
  progress.rejectReason = "Signed Terms & Conditions: the last page is not signed. Please sign it and upload again.";
  progress.uploads.terms = null;
  writeStored(ONBOARDING_KEY, progress);
}

/** True once, right after a demo approval (and clears the flag). */
export function takeCelebrateFlag(): boolean {
  try {
    const on = sessionStorage.getItem(CELEBRATE_KEY) === "1";
    sessionStorage.removeItem(CELEBRATE_KEY);
    return on;
  } catch {
    return false;
  }
}
