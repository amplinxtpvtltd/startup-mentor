"use client";

import Link from "next/link";
import { useRef } from "react";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import { useStartupSession } from "@/lib/portal/session-context";
import { ONBOARDING_DOCS, type OnboardingData, type OnboardingDocKey } from "@/lib/startup/onboarding";
import { useStoredValue } from "@/lib/useStoredValue";
// PROTOTYPE ONLY – remove before release: the demo reads progress and the submit time this browser saved.
import { buildStartupDemoDates, SUBMITTED_AT_KEY } from "@/demo/startup/demoState";
import { useDemoOnboarding } from "@/demo/startup/useDemoOnboarding";
import { StartupRefCard } from "../StartupRefCard";
import { OnboardingChecklist } from "./OnboardingChecklist";
import { StatusCard } from "./StatusCards";

/**
 * Onboarding page (Startup PRD S-11): opens when the startup is SELECTED and stays
 * visible once ONBOARDED. Before that it shows a closed message that points to the
 * final decision.
 *
 * Header: title, "Step n of 4" pill, startup name and reference ID.
 * Body:   status card (one of four) and the 4-step checklist.
 *
 * PRODUCTION: the server sends the progress in `data` and the access state decides
 * whether this page opens at all (a startup below SELECTED is redirected). The
 * prototype reads both from the browser (`useDemoOnboarding`, the demo session).
 */
export function OnboardingScreen({ data }: { data: OnboardingData }) {
  const { user, access } = useStartupSession();
  const progress = useDemoOnboarding(access, data.progress); // PROTOTYPE ONLY – remove before release
  const submittedIso = useStoredValue<string | null>(SUBMITTED_AT_KEY, null); // PROTOTYPE ONLY – remove before release
  const refId = submittedIso ? buildStartupDemoDates(data.preparedAt, submittedIso).refId : data.refId;

  const open = access === "SELECTED" || access === "ONBOARDED";
  const stepThree = useRef<HTMLLIElement>(null);
  const inputs = useRef<Partial<Record<OnboardingDocKey, HTMLInputElement | null>>>({});

  // Steps done (out of 4): 1 and 2 happen offline, 3 is "uploaded and submitted", 4 is "verified".
  const { status } = progress;
  const doneSteps = 2 + (status === "pending" || status === "verified" ? 1 : 0) + (status === "verified" ? 1 : 0);

  /** "Re-upload document": jump to the upload boxes and open the picker of the first empty one. */
  function handleReupload() {
    stepThree.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const firstEmpty = ONBOARDING_DOCS.find((doc) => !progress.uploads[doc.key]);
    if (firstEmpty) inputs.current[firstEmpty.key]?.click();
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom, 0px))" }}>
      <div className="max-w-5xl mx-auto flex flex-col gap-5 sm:gap-6">
        {/* 1. Page header: title, progress pill, startup + reference ID */}
        <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Onboarding</h1>
              {open && (
                <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-primary-container text-label-sm">
                  {status === "verified" ? "Complete" : `Step ${Math.min(doneSteps + 1, 4)} of 4`}
                </span>
              )}
            </div>
            <p className="text-body-md text-text-caption mt-1">Sign and upload your agreements so AmpliNxt can verify them and open full access.</p>
          </div>
          <StartupRefCard name={user.startupName ?? "Your startup"} refId={refId} />
        </section>

        {open ? (
          <div className="flex flex-col gap-5 sm:gap-6">
            <StatusCard progress={progress} onReupload={handleReupload} />
            <OnboardingChecklist progress={progress} doneSteps={doneSteps} stepThreeRef={stepThree} inputs={inputs} />
          </div>
        ) : (
          /* Not selected yet: onboarding is closed */
          <section className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 p-6 sm:p-10 text-center flex flex-col items-center">
            <span className="w-12 h-12 rounded-full bg-surface-card text-outline flex items-center justify-center mb-3">
              <Icon name="lock" size={24} />
            </span>
            <h2 className="text-title text-text-heading">Onboarding opens if your startup is selected</h2>
            <p className="text-body-md text-text-caption mt-1 max-w-sm">You&apos;ll see the final decision under Application &amp; Selection, and get an email.</p>
            <Link href={`${startupRoutes.application}#decision`} className="mt-4 h-11 px-5 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-2">
              View application status
              <Icon name="arrow_forward" size={18} />
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}
