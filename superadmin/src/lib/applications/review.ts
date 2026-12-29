/**
 * Applications tab + Application detail (SA-13, Superadmin PRD §6.3) — API seam. Server-only.
 *
 * Data: database functions `admin_*` (Super Admin and Reviewer only). Each decision locks the
 * application, checks its status again, saves, notifies the startup in its bell and writes the audit
 * row in one transaction; the email follows afterwards (`emailStartup`).
 *
 *  - Opening a Submitted application moves it to Under review ("Submitted" = not opened yet).
 *  - A document's id is its type ("gst"), because a document never uploaded has no row.
 *  - Requested documents are uploaded by the startup on its profile, so they arrive as a profile
 *    edit. Approving the last one moves the application back to Under review.
 *  - Files: private bucket `startup-docs`, 5-minute links, every opening is in the audit log.
 *    No virus scanner is connected yet: only files marked infected are refused.
 */
import { toMs } from "@/lib/supabase/result";
import { callDb, emailStartup, isUuid, signedFileLink, type DecisionAnswer } from "./db";
import { domainLabel, optionLabel } from "./display";
import {
  APPLICATION_DOC_NAME,
  PAGE_SIZE,
  type ApplicationDetail,
  type ApplicationDocKind,
  type ApplicationFilters,
  type ApplicationRow,
  type CohortOption,
  type DomainOption,
  type Outcome,
  type Page,
  type ReviewStatus,
  type TabCounts,
} from "./types";

/** One page of the Applications list, filtered and paged on the server. */
export async function listApplications(filters: ApplicationFilters): Promise<Page<ApplicationRow>> {
  const page = await callDb<{
    total: number;
    rows: { id: string; startup: string; founder: string | null; domains: string[]; cohort: string; submitted_at: string; status: ReviewStatus }[];
  }>("admin_list_applications", {
    p_cohort: isUuid(filters.cohortId) ? filters.cohortId : null,
    p_status: filters.status ?? null,
    p_domain: filters.domain ?? null,
    p_q: filters.q ?? null,
    p_page: filters.page,
    p_size: PAGE_SIZE,
  });
  return {
    total: page.total,
    rows: page.rows.map((r) => ({
      id: r.id,
      startupName: r.startup,
      founderName: r.founder ?? "",
      domain: r.domains.map(domainLabel).join(", "),
      cohortName: r.cohort,
      submittedAt: toMs(r.submitted_at),
      status: r.status,
    })),
  };
}

/** Cohort and domain choices for the filters. */
export async function getApplicationFilterOptions(): Promise<{ cohorts: CohortOption[]; domains: DomainOption[] }> {
  const options = await callDb<{ cohorts: { id: string; name: string; is_default: boolean }[]; domains: string[] }>("admin_application_filter_options");
  return {
    cohorts: options.cohorts.map((c) => ({ id: c.id, name: c.name, isDefault: c.is_default })),
    domains: options.domains.map((d) => ({ value: d, label: domainLabel(d) })),
  };
}

/** Numbers next to the tab names. */
export async function getApplicationTabCounts(): Promise<TabCounts> {
  const n = await callDb<{ new_applications: number; pending_profile_edits: number; pending_verification: number }>("admin_application_tab_counts");
  return { newApplications: n.new_applications, pendingProfileEdits: n.pending_profile_edits, pendingVerification: n.pending_verification };
}

/** The database answer of `admin_open_application`. */
interface ApplicationAnswer {
  id: string;
  status: ReviewStatus;
  cohort: string;
  submitted_at: string;
  reject_reason: string | null;
  decision_reason: string | null;
  reapply_at: string | null;
  startup: string;
  category: string;
  domains: string[];
  founded_year: string | null;
  hq_city: string | null;
  hq_state: string | null;
  website: string | null;
  team_size: string | null;
  stage: string;
  funding: string | null;
  problem: string | null;
  solution: string | null;
  customer: string | null;
  business_model: string | null;
  traction: string | null;
  competitors: string[];
  valuation_inr: string | null;
  founders: { name: string; role: string; email: string | null; phone: string | null }[];
  primary_contact: string | null;
  documents: { type: ApplicationDocKind; file_name: string | null; status: string | null; edit_id: string | null }[];
}

/** One application for the detail page, or null when there is none with this id. Starts the review of a new one. */
export async function getApplication(id: string): Promise<ApplicationDetail | null> {
  if (!isUuid(id)) return null;
  const a = await callDb<ApplicationAnswer | null>("admin_open_application", { p_id: id });
  if (!a) return null;
  // Empty answers are left out; the page shows the rest under a small heading each.
  const profile: [string, string | null][] = [
    ["Problem", a.problem],
    ["Solution", a.solution],
    ["Customer", a.customer],
    ["Business model", a.business_model],
    ["Traction", a.traction],
    ["Competitors", a.competitors.join(", ")],
    ["Valuation", a.valuation_inr === null ? null : `₹${Number(a.valuation_inr).toLocaleString("en-IN")}`],
  ];
  return {
    id: a.id,
    startupName: a.startup,
    status: a.status,
    cohortName: a.cohort,
    category: optionLabel("category", a.category),
    domains: a.domains.map(domainLabel),
    submittedAt: toMs(a.submitted_at),
    foundedYear: a.founded_year === "before-2000" ? "before 2000" : (a.founded_year ?? ""),
    location: [a.hq_city, a.hq_state].filter(Boolean).join(", "),
    website: a.website ?? "",
    teamSize: a.team_size ?? "",
    stage: optionLabel("stage", a.stage),
    fundingStage: optionLabel("funding", a.funding ?? ""),
    founders: a.founders.map((f) => ({ name: f.name, role: f.role, email: f.email ?? "", phone: f.phone ? `+91 ${f.phone}` : "" })),
    primaryContact: a.primary_contact ?? "",
    businessProfile: profile.flatMap(([label, text]) => (text ? [{ label, text }] : [])),
    documents: a.documents.map((d) => ({
      id: d.type,
      name: APPLICATION_DOC_NAME[d.type],
      fileName: d.file_name,
      status: !d.file_name ? "missing" : d.status === "verified" ? "verified" : "pending",
      requested: d.status === "requested",
      pendingEditId: d.edit_id,
    })),
    rejectionReason: a.reject_reason,
    decisionNote: a.decision_reason,
    reapplyFrom: a.reapply_at ? toMs(a.reapply_at) : null,
  };
}

/** Shortlist: moves the application to Selection rounds. */
export async function shortlistApplication(id: string): Promise<Outcome> {
  if (!isUuid(id)) return "not_found";
  const answer = await callDb<DecisionAnswer>("admin_shortlist_application", { p_id: id });
  if (answer.result === "ok") {
    emailStartup(answer, {
      template: "application_shortlisted",
      subject: `${answer.startup} is shortlisted`,
      lines: [`${answer.startup} moved to the selection rounds.`, "AmpliNxt will share the date of the Primary round in the portal and by email."],
      label: "View your application",
      path: "/startup/application#rounds",
    });
  }
  return answer.result;
}

/** Asks the startup to upload the chosen documents, with an optional note. */
export async function requestMissingDocuments(id: string, documentIds: string[], note: string): Promise<Outcome> {
  if (!isUuid(id)) return "not_found";
  const answer = await callDb<DecisionAnswer>("admin_request_documents", { p_id: id, p_docs: documentIds, p_note: note });
  if (answer.result === "ok") {
    emailStartup(answer, {
      template: "application_documents_requested",
      subject: "AmpliNxt needs more documents",
      lines: [`To continue the review of ${answer.startup}, AmpliNxt needs more documents.`, answer.text ?? "", "Upload them under Profile, Edit, Documents."],
      label: "Upload documents",
      path: "/startup/profile/edit",
    });
  }
  return answer.result;
}

/** Rejects the application; the startup sees the reason. */
export async function rejectApplication(id: string, reason: string): Promise<Outcome> {
  if (!isUuid(id)) return "not_found";
  const answer = await callDb<DecisionAnswer>("admin_reject_application", { p_id: id, p_reason: reason });
  if (answer.result === "ok") {
    emailStartup(answer, {
      template: "application_rejected",
      subject: "Your AECO Collective application",
      lines: [`${answer.startup} was not selected this time.`, `Reason: ${reason}`],
      label: "View your application",
      path: "/startup/application#decision",
    });
  }
  return answer.result;
}

/** Ticks (or unticks) "Mark verified" on one uploaded document. */
export async function setApplicationDocumentVerified(id: string, documentId: string, verified: boolean): Promise<Outcome> {
  if (!isUuid(id)) return "not_found";
  return callDb<Outcome>("admin_verify_startup_document", { p_id: id, p_doc: documentId, p_verified: verified });
}

/** A short-lived signed link to one uploaded document, or null when it has no file. */
export async function getApplicationDocumentUrl(id: string, documentId: string, download: boolean): Promise<string | null> {
  if (!isUuid(id)) return null;
  return signedFileLink("startup-docs", await callDb("admin_open_startup_document", { p_id: id, p_doc: documentId }), download);
}
