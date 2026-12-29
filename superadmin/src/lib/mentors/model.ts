/**
 * Mentors (SA-14, Superadmin PRD §6.4) — types, labels and small formatters.
 *
 * Pure module (no server code): imported by server pages, server actions and the
 * client components. The data functions live in `./data.ts` (server-only API seam).
 */
import type { DocumentStatus, InvitationStatus, MentorApprovalStatus, RequestStatus } from "@/lib/status";

/** The three tabs, kept in the address as `?tab=`. */
export type MentorsTab = "invite" | "approve" | "association";
export const MENTOR_TABS: ReadonlyArray<{ value: MentorsTab; label: string }> = [
  { value: "invite", label: "Invite" },
  { value: "approve", label: "Approve" },
  { value: "association", label: "Association" },
];

/** One line under the tabs saying what the open tab is for (prototype copy). */
export const TAB_HINTS: Record<MentorsTab, string> = {
  invite: "Invite a mentor by email, or add one directly and share their sign-in details. Each link works once.",
  approve: "Onboarding approvals and changes to a mentor's organisation or engagement model.",
  association: "Extend, renew or close requests from mentors.",
};

/** Unknown `?tab=` values open the Invite tab. */
export function parseMentorsTab(value: string | undefined): MentorsTab {
  return value === "approve" || value === "association" ? value : "invite";
}

/** How an admin-added mentor signs in for the first time (System Design §4). */
export type SignInMethod = "password" | "link";

/** One line of the Invite tab: an emailed invitation, or a mentor the Super Admin added directly. */
export type InviteRow =
  | { kind: "invitation"; id: string; name: string; email: string; sentAt: number; status: InvitationStatus }
  | { kind: "admin_added"; id: string; mentorId: string; name: string; email: string; addedAt: number; method: SignInMethod };

/** What a mentor approval is about. */
export type ApprovalType = "onboarding" | "profile_change";
export const APPROVAL_TYPE_LABEL: Record<ApprovalType, string> = {
  onboarding: "Onboarding",
  profile_change: "Profile change",
};

/** Status of one approval record (Approve tab); labels and colours: `MENTOR_APPROVAL_STATUS` in `@/lib/status`. */
export type ApprovalStatus = MentorApprovalStatus;

export interface ApprovalRow {
  id: string;
  mentorName: string;
  type: ApprovalType;
  submittedAt: number;
  status: ApprovalStatus;
}

/** What an Active mentor asks for in the Association tab. */
export type AssociationKind = "renew" | "extend" | "close";
export const ASSOCIATION_KIND_LABEL: Record<AssociationKind, string> = { renew: "Renew", extend: "Extend", close: "Close" };

/** Association requests use the shared request statuses (PRD §7 "Any request"). */
export interface AssociationRow {
  id: string;
  mentorName: string;
  kind: AssociationKind;
  submittedAt: number;
  status: RequestStatus;
}

/** A list page from the server. */
export interface Paged<T> {
  rows: T[];
  total: number;
}

/** Pending counts shown on the Approve and Association tabs. */
export interface MentorTabCounts {
  approvalsPending: number;
  associationsPending: number;
}

/** The mentor's engagement terms (set in the mentor's Profile, Mentor PRD M-26). */
export interface EngagementModel {
  model: "paid" | "pro_bono" | "equity";
  hoursPerMonth: number;
  maxStartups: number;
}
export const ENGAGEMENT_LABEL: Record<EngagementModel["model"], string> = { paid: "Paid", pro_bono: "Pro bono", equity: "Equity" };

/** "Pro bono · 6 hours a month · up to 4 startups" (prototype wording). */
export function engagementSummary(e: EngagementModel): string {
  const hours = e.hoursPerMonth === 1 ? "1 hour a month" : `${e.hoursPerMonth} hours a month`;
  const max = e.maxStartups === 1 ? "up to 1 startup" : `up to ${e.maxStartups} startups`;
  return `${ENGAGEMENT_LABEL[e.model]} · ${hours} · ${max}`;
}

/**
 * A signed document of a mentor. View / Download go through `adminRoutes.mentorDocument`, which checks
 * the role and makes a short-lived signed link (private bucket, System Design §8).
 */
export interface StoredDocument {
  id: string;
  /** "Signed NDA" or "Signed MoA". */
  label: string;
  fileName: string;
  status: DocumentStatus;
  /** Why it needs a new upload (only when rejected). */
  reason: string | null;
  /** True when the file failed the virus scan: it can never be opened. */
  infected: boolean;
}

/**
 * Items the admin can ask the mentor to fix (Request changes pop-up, prototype 17b). Each one is a step of
 * the mentor's onboarding. The engagement model is not here: the mentor sets it in Profile after approval
 * (Mentor PRD, 10 Dec 2026), so there would be no page to fix it on.
 */
export const CHANGE_ITEMS = ["Personal details", "Professional details", "Expertise", "Signed NDA", "Signed MoA"] as const;
export type ChangeItem = (typeof CHANGE_ITEMS)[number];

/** One field of a pending profile change: what the mentor had, and what they asked for. */
export interface ProfileChange {
  field: "organisation" | "engagement_model";
  from: string;
  to: string;
}

/** Everything the Mentor review page shows. */
export interface ApprovalDetail {
  id: string;
  mentorId: string;
  mentorName: string;
  type: ApprovalType;
  status: ApprovalStatus;
  submittedAt: number;
  designation: string;
  organisation: string;
  /** "10–15 years" (stored as a range), or "" when not given. */
  experience: string;
  city: string;
  expertise: string[];
  /** Null until the mentor sets it in Profile. */
  engagement: EngagementModel | null;
  /** Visible to AmpliNxt only (System Design §6). */
  email: string;
  phone: string;
  documents: StoredDocument[];
  /** Profile changes only: old → new values. */
  changes: ProfileChange[];
  /** Set when status is changes_requested. */
  requestedChanges: { items: ChangeItem[]; note: string } | null;
  /** Set when status is not_approved. */
  reason: string | null;
}

/** Everything the Association detail page shows. */
export interface AssociationDetail {
  id: string;
  mentorId: string;
  mentorName: string;
  kind: AssociationKind;
  status: RequestStatus;
  submittedAt: number;
  engagement: EngagementModel | null;
  /** When the current association ends (ms, UTC); null when no end date is set. */
  endsAt: number | null;
  /** Startups still New or Active with this mentor. A Close needs 0 (PRD §6.4). */
  openStartups: number;
  /** The signed NDA and MoA AmpliNxt has on file, to check before a Renew or Extend (none for Close). */
  documents: StoredDocument[];
  /** The mentor's note, if any. */
  note: string | null;
  /** Set when status is rejected. */
  reason: string | null;
}

/**
 * Sign-in details returned ONCE by the server after Create mentor / Reset password / Resend link.
 * Never stored (no state after the window closes, no storage, no logs). The server keeps only a hash.
 */
export interface IssuedCredential {
  mentorId: string;
  mentorName: string;
  /** The username is the mentor's email. */
  username: string;
  method: SignInMethod;
  /** Temporary password, or the full set-password link. */
  secret: string;
  expiresAt: number;
}

// ---------- Blank documents ----------

/** The two documents every mentor signs. */
export const MENTOR_TEMPLATES = [
  { kind: "nda", name: "NDA" },
  { kind: "moa", name: "MoA" },
] as const;
export type MentorTemplateKind = (typeof MENTOR_TEMPLATES)[number]["kind"];
export interface MentorTemplate {
  kind: MentorTemplateKind;
  fileName: string;
  version: number;
}
