/**
 * Data shapes of the Mentors screens in the Startup portal (Startup PRD S-13 to S-15).
 * Production: these come from the server API. The mentor directory never
 * includes a mentor's email or phone (connection rule, PRD §3.1).
 */

/** How a mentor offers their time (PRD S-13). */
export type EngagementModel = "probono" | "paid" | "equity";

export interface Mentor {
  id: string;
  name: string;
  title: string;
  years: number;
  expertise: string[];
  domains: string[];
  model: EngagementModel;
  /** Hours per month the mentor offers. */
  hours: number;
  bio: string;
  skills: string[];
}

/** The startup's link with a mentor. `accepted` = connected, after AmpliNxt accepted a first session. */
export interface MentorRequest {
  status: "accepted";
  focus: string;
  /** ISO date text of when it started. */
  sentAt: string;
}

/** Look of each engagement model's badge. */
export interface ModelBadge {
  label: string;
  /** Classes for the badge background and text. */
  className: string;
  /** Classes for the small dot. */
  dotClassName: string;
}

/** Badge colours (PRD S-13): Pro bono green, Paid blue, Equity purple. The look lives in the app; the model key comes from the server. */
export const MODEL_BADGES: Record<EngagementModel, ModelBadge> = {
  probono: { label: "Pro bono", className: "bg-status-success/10 text-status-success", dotClassName: "bg-status-success" },
  paid: { label: "Paid", className: "bg-surface-container-high text-primary-container", dotClassName: "bg-primary-container" },
  equity: { label: "Equity", className: "bg-purple-50 text-purple-700", dotClassName: "bg-purple-600" },
};
