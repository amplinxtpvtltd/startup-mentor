"use client";

import { useMemo } from "react";
import { useStartupSession } from "@/lib/portal/session-context";
import type { OnboardedDashboard as OnboardedData, ReviewDashboard as ReviewData } from "@/lib/startup/dashboard";
import { useStoredValue } from "@/lib/useStoredValue";
import { DEMO_ONBOARDING_IN_PROGRESS } from "@/demo/startup/onboardingDemo";
import { useDemoOnboarding } from "@/demo/startup/useDemoOnboarding";
// PROTOTYPE ONLY – remove before release: the demo reads progress the other screens saved in this browser.
import { buildStartupDemoDates, SUBMITTED_AT_KEY } from "@/demo/startup/demoState";
import { OnboardedDashboard } from "./OnboardedDashboard";
import { ReviewDashboard } from "./ReviewDashboard";

/**
 * Picks the dashboard view for the startup's access state (Startup PRD §2.2):
 *  - SUBMITTED / UNDER_REVIEW / SHORTLISTED  -> "under review" view
 *  - SELECTED / ONBOARDED                    -> onboarded view (with the onboarding card)
 *
 * PRODUCTION: the server already knows the access state, so the page loads and
 * renders only the matching view. The prototype loads both because its access
 * state (the demo unlock switch) lives in the browser.
 */
export function DashboardScreen({ review, onboarded }: { review: ReviewData; onboarded: OnboardedData }) {
  const { access } = useStartupSession();

  // PROTOTYPE ONLY – remove before release: use the submit time and onboarding progress this browser saved.
  const submittedIso = useStoredValue<string | null>(SUBMITTED_AT_KEY, null);
  const onboardingProgress = useDemoOnboarding(access, DEMO_ONBOARDING_IN_PROGRESS);
  const reviewData = useMemo<ReviewData>(() => {
    if (!submittedIso) return review;
    const dates = buildStartupDemoDates(review.preparedAt, submittedIso);
    return { ...review, refId: dates.refId, registered: dates.registered, submitted: dates.submitted };
  }, [review, submittedIso]);

  if (access === "SELECTED" || access === "ONBOARDED") {
    return <OnboardedDashboard data={onboarded} onboarding={onboardingProgress} />;
  }
  return <ReviewDashboard data={reviewData} />;
}
