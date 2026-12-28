"use client";

import { useStartupSession } from "@/lib/portal/session-context";
import type { OnboardedDashboard as OnboardedData, ReviewDashboard as ReviewData } from "@/lib/startup/dashboard";
import { OnboardedDashboard } from "./OnboardedDashboard";
import { ReviewDashboard } from "./ReviewDashboard";

/**
 * Picks the dashboard view for the startup's access state (Startup PRD §2.2):
 *  - SUBMITTED / UNDER_REVIEW / SHORTLISTED  -> "under review" view
 *  - SELECTED / ONBOARDED                    -> onboarded view (with the onboarding card)
 *
 * The access state comes from the signed-in session the server sent. All data
 * (dates, reference ID, onboarding progress) comes from the server as page data.
 */
export function DashboardScreen({ review, onboarded }: { review: ReviewData; onboarded: OnboardedData }) {
  const { access } = useStartupSession();

  // Selected / onboarded startups see the onboarding card and their program numbers.
  if (access === "SELECTED" || access === "ONBOARDED") {
    return <OnboardedDashboard data={onboarded} onboarding={onboarded.onboarding} />;
  }
  // Everyone earlier in the funnel sees the review tracker.
  return <ReviewDashboard data={review} />;
}
