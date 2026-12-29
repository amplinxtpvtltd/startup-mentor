/**
 * Onboarding tab + Verify documents (SA-13, Superadmin PRD §6.3) — API seam. Server-only.
 *
 * Data: database functions `admin_*` (Super Admin and Reviewer only) and the private bucket
 * `onboarding-docs`. The id of a record is the application id (one per selected startup).
 *
 *  - A signed copy counts as received once the startup pressed "Submit for verification".
 *  - Verify needs both copies; it moves the application to Onboarded, which opens Boot Camp,
 *    Mentors and Investor Connect for the startup.
 *  - Reject clears the rejected file. The startup uploads a new one and sends both again.
 *  - A new template is a new version; the old file is kept and startups always get the newest.
 *  - No virus scanner is connected yet: only files marked infected are refused.
 */
import { randomUUID } from "node:crypto";
import { templateFileName } from "@/lib/server/templateFiles";
import { must, toMs } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { callDb, emailStartup, isUuid, signedFileLink, type DecisionAnswer } from "./db";
import { ONBOARDING_DOC_KINDS, PAGE_SIZE, type OnboardingDoc, type OnboardingDocKind, type OnboardingRow, type OnboardingStatus, type OnboardingTemplate, type Outcome, type Page } from "./types";

interface DocAnswer {
  file_name: string | null;
  uploaded_at: string;
  status: OnboardingStatus;
  reason: string | null;
}

/** Runs the list function: a page of records, or the one record with this id. */
async function readOnboarding(args: { p_id: string | null; p_q: string | null; p_page: number }): Promise<Page<OnboardingRow>> {
  const page = await callDb<{
    total: number;
    rows: { id: string; startup: string; founder: string | null; cohort: string; status: OnboardingStatus; docs: Partial<Record<OnboardingDocKind, DocAnswer>> }[];
  }>("admin_list_onboarding", { ...args, p_size: PAGE_SIZE });
  const toDoc = (d: DocAnswer | undefined): OnboardingDoc | null => (d ? { fileName: d.file_name, uploadedAt: toMs(d.uploaded_at), status: d.status, reason: d.reason } : null);
  return {
    total: page.total,
    rows: page.rows.map((r) => ({
      id: r.id,
      startupName: r.startup,
      founderName: r.founder ?? "",
      cohortName: r.cohort,
      status: r.status,
      docs: { agreement: toDoc(r.docs.agreement), terms: toDoc(r.docs.terms) },
    })),
  };
}

/** Onboarding records, paged on the server. */
export async function listOnboarding(filters: { q?: string; page: number }): Promise<Page<OnboardingRow>> {
  return readOnboarding({ p_id: null, p_q: filters.q ?? null, p_page: filters.page });
}

/** One onboarding record, or null when there is none with this id. */
export async function getOnboarding(id: string): Promise<OnboardingRow | null> {
  if (!isUuid(id)) return null;
  return (await readOnboarding({ p_id: id, p_q: null, p_page: 1 })).rows[0] ?? null;
}

/** The current Program Agreement and Terms & Conditions templates. */
export async function getOnboardingTemplates(): Promise<OnboardingTemplate[]> {
  const rows = must(
    "onboarding_templates",
    await (await createClient()).from("onboarding_templates").select("kind, version, file_name").order("version", { ascending: false }),
  ) as { kind: OnboardingDocKind; version: number; file_name: string }[];
  // Newest first, so the first row of a kind is the one startups download.
  return ONBOARDING_DOC_KINDS.flatMap((kind) => {
    const newest = rows.find((r) => r.kind === kind);
    return newest ? [{ kind, fileName: newest.file_name, version: newest.version }] : [];
  });
}

/** Saves a new version of one template (a PDF already checked by the server action). */
export async function replaceOnboardingTemplate(kind: OnboardingDocKind, file: { name: string; bytes: Uint8Array }): Promise<void> {
  const path = `templates/${kind}-${randomUUID()}.pdf`; // a random name: an old version is never overwritten
  const { error } = await (await createClient()).storage.from("onboarding-docs").upload(path, file.bytes, { contentType: "application/pdf", upsert: false });
  if (error) throw new Error(`upload onboarding-docs: ${error.message}`);
  await callDb<number>("admin_add_onboarding_template", { p_kind: kind, p_path: path, p_file_name: templateFileName(file.name) });
}

/** Verify both signed documents and mark the startup Onboarded. */
export async function verifyOnboarding(id: string): Promise<Outcome> {
  if (!isUuid(id)) return "not_found";
  const answer = await callDb<DecisionAnswer>("admin_verify_onboarding", { p_id: id });
  if (answer.result === "ok") {
    emailStartup(answer, {
      template: "onboarding_verified",
      subject: "You are onboarded",
      lines: [`AmpliNxt verified the documents of ${answer.startup}.`, "Boot Camp, Mentors and Investor Connect are open now."],
      label: "Open the portal",
      path: "/startup/onboarding",
    });
  }
  return answer.result;
}

/** Reject one or both signed documents; the startup sees the reason and uploads again. */
export async function rejectOnboardingDocuments(id: string, kinds: OnboardingDocKind[], reason: string): Promise<Outcome> {
  if (!isUuid(id)) return "not_found";
  const answer = await callDb<DecisionAnswer>("admin_reject_onboarding_documents", { p_id: id, p_kinds: kinds, p_reason: reason });
  if (answer.result === "ok") {
    emailStartup(answer, {
      template: "onboarding_rejected",
      subject: "Please upload your signed documents again",
      lines: [`AmpliNxt needs a new signed copy from ${answer.startup}: ${answer.text ?? ""}.`, `Reason: ${reason}`],
      label: "Upload again",
      path: "/startup/onboarding",
    });
  }
  return answer.result;
}

/** A short-lived signed link to one signed document, or null when it is not uploaded. */
export async function getOnboardingDocumentUrl(id: string, kind: OnboardingDocKind, download: boolean): Promise<string | null> {
  if (!isUuid(id)) return null;
  return signedFileLink("onboarding-docs", await callDb("admin_open_onboarding_document", { p_id: id, p_kind: kind }), download);
}
