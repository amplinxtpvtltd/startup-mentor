"use client";

import type { OnboardedDashboard as OnboardedData, ReviewDashboard as ReviewData } from "@/lib/startup/dashboard";
import { OnboardedDashboard } from "./OnboardedDashboard";
import { ReviewDashboard } from "./ReviewDashboard";

/**
 * Picks the dashboard view for the startup's access state (Startup PRD §2.2):
 *  - SUBMITTED / UNDER_REVIEW / SHORTLISTED  -> "under review" view
 *  - SELECTED / ONBOARDED                    -> onboarded view (with the onboarding card)
 *
 * The page (server) loads only the view that matches the access state and leaves the other null.
 */
export function DashboardScreen({ review, onboarded }: { review: ReviewData | null; onboarded: OnboardedData | null }) {

  // Selected / onboarded startups see the onboarding card and their program numbers.
  if (onboarded) {
    return <OnboardedDashboard data={onboarded} onboarding={onboarded.onboarding} />;
  }
  // Everyone earlier in the funnel sees the review tracker.
  return review && <ReviewDashboard data={review} />;
}
