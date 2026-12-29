/**
 * Every status in the panel, with its label and badge colour — Superadmin PRD §7.
 *
 * One place, so the same status looks the same on every page (list, detail,
 * dashboard). Values match the database enums (snake_case); labels are what people
 * read. Colours: amber = pending / warning, green = done, grey = closed,
 * blue = scheduled, red = rejected / error.
 *
 * Use with <StatusBadge kind="request" status={row.status} />.
 */
import type { BadgeTone } from "@/components/ui/Badge";

type StatusMap<S extends string> = Record<S, { label: string; tone: BadgeTone }>;

export type RequestStatus = "pending" | "accepted" | "rejected" | "withdrawn";
export const REQUEST_STATUS: StatusMap<RequestStatus> = {
  pending: { label: "Pending", tone: "amber" },
  accepted: { label: "Accepted", tone: "green" },
  rejected: { label: "Rejected", tone: "grey" },
  withdrawn: { label: "Withdrawn", tone: "grey" },
};

export type SessionStatus = "scheduled" | "completed" | "cancelled" | "link_missing";
export const SESSION_STATUS: StatusMap<SessionStatus> = {
  scheduled: { label: "Scheduled", tone: "blue" },
  completed: { label: "Completed", tone: "green" },
  cancelled: { label: "Cancelled", tone: "grey" },
  link_missing: { label: "Link missing", tone: "amber" },
};

export type OfferStatus = "pending" | "assigned" | "not_this_time" | "withdrawn";
export const OFFER_STATUS: StatusMap<OfferStatus> = {
  pending: { label: "Pending", tone: "amber" },
  assigned: { label: "Assigned", tone: "green" },
  not_this_time: { label: "Not this time", tone: "grey" },
  withdrawn: { label: "Withdrawn by mentor", tone: "grey" },
};

export type SupportStatus = "open" | "replied";
export const SUPPORT_STATUS: StatusMap<SupportStatus> = {
  open: { label: "Open", tone: "amber" },
  replied: { label: "Replied", tone: "green" },
};

/** Application statuses, in pipeline order (Startup PRD §7.1). */
export type ApplicationStatus =
  | "submitted"
  | "under_review"
  | "shortlisted"
  | "selected"
  | "waitlisted"
  | "not_selected"
  | "onboarded";
export const APPLICATION_STATUS: StatusMap<ApplicationStatus> = {
  submitted: { label: "Submitted", tone: "grey" },
  under_review: { label: "Under review", tone: "amber" },
  shortlisted: { label: "Shortlisted", tone: "blue" },
  selected: { label: "Selected", tone: "green" },
  waitlisted: { label: "Waitlisted", tone: "amber" },
  not_selected: { label: "Not selected", tone: "red" },
  onboarded: { label: "Onboarded", tone: "green" },
};
export const APPLICATION_STATUS_ORDER: readonly ApplicationStatus[] = [
  "submitted",
  "under_review",
  "shortlisted",
  "selected",
  "waitlisted",
  "not_selected",
  "onboarded",
];

export type CohortStatus = "open" | "disabled";
export const COHORT_STATUS: StatusMap<CohortStatus> = {
  open: { label: "Open", tone: "green" },
  disabled: { label: "Disabled", tone: "grey" },
};

/** "Requested" = not uploaded yet, but the admin asked for it ("Request missing documents"). */
export type DocumentStatus = "pending" | "verified" | "rejected" | "missing" | "requested";
export const DOCUMENT_STATUS: StatusMap<DocumentStatus> = {
  pending: { label: "Pending verification", tone: "amber" },
  verified: { label: "Verified", tone: "green" },
  rejected: { label: "Rejected", tone: "red" },
  missing: { label: "Not uploaded", tone: "grey" },
  requested: { label: "Requested", tone: "amber" },
};

export type MentorStatus = "pending_approval" | "changes_requested" | "not_approved" | "active" | "blocked";
export const MENTOR_STATUS: StatusMap<MentorStatus> = {
  pending_approval: { label: "Pending approval", tone: "amber" },
  changes_requested: { label: "Changes requested", tone: "blue" },
  not_approved: { label: "Not approved", tone: "red" },
  active: { label: "Active", tone: "green" },
  blocked: { label: "Blocked", tone: "grey" },
};

export type InvitationStatus = "sent" | "accepted" | "expired";
export const INVITATION_STATUS: StatusMap<InvitationStatus> = {
  sent: { label: "Sent", tone: "blue" },
  accepted: { label: "Accepted", tone: "green" },
  expired: { label: "Expired", tone: "red" },
};

/**
 * Application status while in review: the pipeline above plus two review outcomes the
 * prototype and Startup PRD §7.1 use ("Documents requested" amber, "Rejected" red = closed negatively).
 */
export type ReviewStatus = ApplicationStatus | "documents_requested" | "rejected";
export const REVIEW_STATUS: StatusMap<ReviewStatus> = {
  ...APPLICATION_STATUS,
  documents_requested: { label: "Documents requested", tone: "amber" },
  rejected: { label: "Rejected", tone: "red" },
};

/** One selection round of an application (Selection rounds tab). */
export type RoundStatus = "not_scheduled" | "scheduled" | "attended";
export const ROUND_STATUS: StatusMap<RoundStatus> = {
  not_scheduled: { label: "Not scheduled", tone: "grey" },
  scheduled: { label: "Scheduled", tone: "blue" },
  attended: { label: "Attended", tone: "green" },
};

/**
 * One mentor approval record (Mentors → Approve tab). "Accepted" is the record's result;
 * the mentor's own status (`MENTOR_STATUS`) then becomes Active.
 */
export type MentorApprovalStatus = "pending_approval" | "changes_requested" | "accepted" | "not_approved" | "withdrawn";
export const MENTOR_APPROVAL_STATUS: StatusMap<MentorApprovalStatus> = {
  pending_approval: { label: "Pending approval", tone: "amber" },
  changes_requested: { label: "Changes requested", tone: "blue" },
  accepted: { label: "Accepted", tone: "green" },
  not_approved: { label: "Not approved", tone: "red" },
  withdrawn: { label: "Withdrawn", tone: "grey" }, // a profile change the mentor took back
};

/**
 * One line of the Mentors → Invite tab: an emailed invitation (its invitation status), or a
 * mentor the Super Admin added directly ("Added by admin", green, prototype `mentors.html`).
 */
export type MentorInviteStatus = InvitationStatus | "added_by_admin";
export const MENTOR_INVITE_STATUS: StatusMap<MentorInviteStatus> = {
  ...INVITATION_STATUS,
  added_by_admin: { label: "Added by admin", tone: "green" },
};

/** Account status in Users (prototype `users.html`: Active green, Pending amber, Blocked red). */
export type UserStatus = "active" | "pending" | "blocked";
export const USER_STATUS: StatusMap<UserStatus> = {
  active: { label: "Active", tone: "green" },
  pending: { label: "Pending", tone: "amber" },
  blocked: { label: "Blocked", tone: "red" },
};

/** Panel team member (Team and roles): Invited = has not set a password yet; Deactivated = cannot log in. */
export type TeamMemberStatus = "active" | "invited" | "deactivated";
export const TEAM_STATUS: StatusMap<TeamMemberStatus> = {
  active: { label: "Active", tone: "green" },
  invited: { label: "Invited", tone: "amber" },
  deactivated: { label: "Deactivated", tone: "grey" },
};

/** SOPs: Draft = only the team sees it (grey); Published = startups see it (green). */
export type SopStatus = "draft" | "published";
export const SOP_STATUS: StatusMap<SopStatus> = {
  published: { label: "Published", tone: "green" },
  draft: { label: "Draft", tone: "grey" },
};

/** Boot Camp sessions (prototype boot-camp.html; PRD §7 has no list yet). */
export type BootcampStatus = "draft" | "published" | "completed";
export const BOOTCAMP_STATUS: StatusMap<BootcampStatus> = {
  draft: { label: "Draft", tone: "grey" },
  published: { label: "Published", tone: "blue" },
  completed: { label: "Completed", tone: "green" },
};

/** All maps by kind, for <StatusBadge kind=… status=… />. */
export const STATUS_MAPS = {
  request: REQUEST_STATUS,
  session: SESSION_STATUS,
  offer: OFFER_STATUS,
  support: SUPPORT_STATUS,
  application: APPLICATION_STATUS,
  cohort: COHORT_STATUS,
  document: DOCUMENT_STATUS,
  mentor: MENTOR_STATUS,
  invitation: INVITATION_STATUS,
  bootcamp: BOOTCAMP_STATUS,
  review: REVIEW_STATUS,
  round: ROUND_STATUS,
  mentor_approval: MENTOR_APPROVAL_STATUS,
  mentor_invite: MENTOR_INVITE_STATUS,
  user: USER_STATUS,
  team: TEAM_STATUS,
  sop: SOP_STATUS,
} as const;

export type StatusKind = keyof typeof STATUS_MAPS;
