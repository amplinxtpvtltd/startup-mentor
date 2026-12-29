/**
 * Applications (SA-13, Superadmin PRD §6.3): the shared types of the five tabs and the
 * three detail pages. Plain types and constants only, so both server pages and client
 * components can import this file.
 *
 * Statuses use the snake_case values of the database enums (`@/lib/status`).
 * Times are numbers (ms, UTC); the screen shows them in IST (`@/lib/datetime`).
 */
import type { DocumentStatus, RequestStatus, ReviewStatus } from "@/lib/status";

/* ------------------------------------------------------------------ tabs + paging */

/** The five tabs, as kept in the address (`?tab=…`). "applications" is the default (no `tab`). */
export type ApplicationsTab = "applications" | "selection-rounds" | "final-decision" | "profile-edits" | "onboarding";
export const APPLICATIONS_TABS: readonly ApplicationsTab[] = [
  "applications",
  "selection-rounds",
  "final-decision",
  "profile-edits",
  "onboarding",
];

/** Rows per page for every list on this page (the server pages and counts). */
export const PAGE_SIZE = 20;

/** One page of a list, plus how many rows match in total (for the pager). */
export interface Page<T> {
  rows: T[];
  total: number;
}

/** A cohort in the filter drop-downs. */
export interface CohortOption {
  id: string;
  name: string;
  isDefault: boolean;
}

/** Numbers shown next to the tab names. */
export interface TabCounts {
  /** Applications with status Submitted (new, not opened yet). */
  newApplications: number;
  /** Profile edits waiting for a decision. */
  pendingProfileEdits: number;
  /** Onboarding records waiting for document verification. */
  pendingVerification: number;
}

/* ------------------------------------------------------------------ result of a change */

/**
 * What a change answers. "ok" = saved. The others are refusals a person can act on (somebody else
 * was faster, a step is missing); `OUTCOME_MESSAGE` in `rules.ts` has the sentence for each.
 */
export type Outcome =
  | "ok"
  | "not_found"
  | "wrong_status"
  | "already_decided"
  | "already_uploaded"
  | "in_past"
  | "primary_first"
  | "already_held"
  | "not_scheduled"
  | "rounds_open"
  | "documents_not_ready"
  | "withdrawn";

/* ------------------------------------------------------------------ Applications tab + detail */

/** Status of an application in review: the PRD §7 pipeline plus "Documents requested" and "Rejected" (`@/lib/status`). */
export type { ReviewStatus };

/** Status filter options, in the prototype's order. */
export const REVIEW_STATUS_ORDER: readonly ReviewStatus[] = [
  "submitted",
  "under_review",
  "documents_requested",
  "shortlisted",
  "selected",
  "waitlisted",
  "not_selected",
  "rejected",
  "onboarded",
];

/** Filters of the Applications tab (all optional except the page). */
export interface ApplicationFilters {
  cohortId?: string;
  status?: ReviewStatus;
  domain?: string;
  q?: string;
  page: number;
}

/** An innovation domain in the filter: the stored key and its words. */
export interface DomainOption {
  value: string;
  label: string;
}

/** One row of the Applications list. */
export interface ApplicationRow {
  id: string;
  startupName: string;
  founderName: string;
  /** Innovation domains in words, separated by commas. */
  domain: string;
  cohortName: string;
  submittedAt: number;
  status: ReviewStatus;
}

/** A founder on the application (contact details are visible to AmpliNxt only, PRD §9). */
export interface Founder {
  name: string;
  role: string;
  email: string;
  phone: string;
}

/** The five documents of an application (`startup_documents.doc_type`). */
export type ApplicationDocKind = "pitch" | "coi" | "pan" | "gst" | "dpiit";
export const APPLICATION_DOC_NAME: Record<ApplicationDocKind, string> = {
  pitch: "Pitch deck",
  coi: "Certificate of Incorporation",
  pan: "Company PAN",
  gst: "GST certificate",
  dpiit: "DPIIT recognition",
};

/** A document the startup uploaded (or did not) with its application. */
export interface ApplicationDocument {
  /** The document type: a document never uploaded has no record of its own. */
  id: ApplicationDocKind;
  name: string;
  /** File name, or null when the startup has not uploaded it. */
  fileName: string | null;
  /** "missing" = not uploaded. */
  status: Extract<DocumentStatus, "pending" | "verified" | "missing">;
  /** True when AmpliNxt asked the startup to upload it ("Request missing documents"). */
  requested: boolean;
  /** Id of the profile edit that brings a new file for this document, while it waits for a decision. */
  pendingEditId: string | null;
}

/** Everything the Application detail page shows. */
export interface ApplicationDetail {
  id: string;
  startupName: string;
  status: ReviewStatus;
  cohortName: string;
  category: string;
  domains: string[];
  submittedAt: number;
  /** "2023", "before 2000" or empty. */
  foundedYear: string;
  location: string;
  website: string;
  /** A range such as "6-10", or empty. */
  teamSize: string;
  stage: string;
  fundingStage: string;
  founders: Founder[];
  primaryContact: string;
  /** The answers of the business profile, each with its heading. */
  businessProfile: { label: string; text: string }[];
  documents: ApplicationDocument[];
  /** Reason given when the application was rejected (shown in the result banner). */
  rejectionReason: string | null;
  /** Note or reason of the final decision, and the first day the startup may apply again (ms). */
  decisionNote: string | null;
  reapplyFrom: number | null;
}

/* ------------------------------------------------------------------ Selection rounds tab */

export type RoundKind = "primary" | "secondary";
export type RoundResult = "qualified" | "not_qualified";

/** A round that is booked and not held yet. */
export interface ScheduledRound {
  state: "scheduled";
  startsAt: number;
  durationMin: number;
  meetingLink: string | null;
  attendanceConfirmed: boolean;
}

/** A round that is booked (not held yet) or held with a recorded result. */
export type Round =
  | ScheduledRound
  | { state: "attended"; startsAt: number; result: RoundResult };

/** One startup in selection rounds; null = that round is not scheduled yet. */
export interface RoundRow {
  applicationId: string;
  startupName: string;
  founderName: string;
  primary: Round | null;
  secondary: Round | null;
}

/** Durations offered when scheduling a round (minutes). */
export const ROUND_DURATIONS = [30, 45, 60] as const;
export type RoundDuration = (typeof ROUND_DURATIONS)[number];

/* ------------------------------------------------------------------ Final decision tab */

export type FinalDecision = "selected" | "waitlisted" | "not_selected";
export const FINAL_DECISIONS: readonly FinalDecision[] = ["selected", "waitlisted", "not_selected"];

/** Decision filter: "pending" = no decision yet. */
export type DecisionFilter = "pending" | FinalDecision;
export const DECISION_FILTERS: readonly DecisionFilter[] = ["pending", "selected", "waitlisted", "not_selected"];

/** One startup that qualified in both rounds (or already has a decision). */
export interface FinalRow {
  applicationId: string;
  startupName: string;
  founderName: string;
  cohortName: string;
  decision: { value: FinalDecision; decidedAt: number } | null;
}

/* ------------------------------------------------------------------ Profile edits tab + detail */

/** A key profile edit is a request (System Design §5 `requests.type = profile_change`). */
export type ProfileEditStatus = Extract<RequestStatus, "pending" | "accepted" | "rejected">;

export interface ProfileEditRow {
  id: string;
  startupName: string;
  founderName: string;
  /** Names of the changed fields ("Startup name", "Category"). */
  fields: string[];
  requestedAt: number;
  status: ProfileEditStatus;
}

export interface ProfileEditChange {
  field: string;
  current: string;
  requested: string;
}

export interface ProfileEditDetail extends ProfileEditRow {
  changes: ProfileEditChange[];
  /** True for a company document: the new file can be opened before deciding. */
  hasFile: boolean;
  /** Reason given when the edit was rejected. */
  rejectionReason: string | null;
}

/* ------------------------------------------------------------------ Onboarding tab + Verify documents */

/** The two documents a selected startup signs (Program Agreement, Terms & Conditions). */
export type OnboardingDocKind = "agreement" | "terms";
export const ONBOARDING_DOC_KINDS: readonly OnboardingDocKind[] = ["agreement", "terms"];
export const ONBOARDING_DOC_NAME: Record<OnboardingDocKind, string> = {
  agreement: "Program Agreement",
  terms: "Terms & Conditions",
};

/** Check status of one signed document and of the whole record (PRD §7 "Document check"). */
export type OnboardingStatus = Extract<DocumentStatus, "pending" | "verified" | "rejected">;

export interface OnboardingDoc {
  /** Null after a rejection: the file was cleared so the startup can upload a new one. */
  fileName: string | null;
  uploadedAt: number;
  status: OnboardingStatus;
  /** Reason shown to the startup when this document was rejected. */
  reason: string | null;
}

/** One selected startup in onboarding. A null document = not sent to AmpliNxt yet. */
export interface OnboardingRow {
  /** The application id. */
  id: string;
  startupName: string;
  founderName: string;
  cohortName: string;
  docs: Record<OnboardingDocKind, OnboardingDoc | null>;
  status: OnboardingStatus;
}

/** The current template a startup downloads and signs. */
export interface OnboardingTemplate {
  kind: OnboardingDocKind;
  fileName: string;
  version: number;
}

/* ------------------------------------------------------------------ list page (all tabs) */

/** Search, filters and page read from the address (each tab uses its own subset). */
export interface ListQuery {
  q?: string;
  page: number;
  cohort?: string;
  status?: ReviewStatus;
  domain?: string;
  decision?: DecisionFilter;
}

/** What the server page loaded for the open tab. */
export type ApplicationsTabData =
  | { tab: "applications"; list: Page<ApplicationRow> }
  | { tab: "selection-rounds"; list: Page<RoundRow> }
  | { tab: "final-decision"; list: Page<FinalRow> }
  | { tab: "profile-edits"; list: Page<ProfileEditRow> }
  | { tab: "onboarding"; list: Page<OnboardingRow>; templates: OnboardingTemplate[] };
