"use server";

/**
 * Server actions of the Applications tab, Application detail, Selection rounds and Final
 * decision (SA-13, Superadmin PRD §6.3). They run on the server only.
 *
 * Every action:
 *  1. checks the session and that the role may EDIT Applications (Super Admin, Reviewer);
 *  2. re-checks every input (the browser checks are only for quick feedback);
 *  3. calls the API seam through `runDecision` (errors never reach the browser raw, and a refusal
 *     such as "already decided" becomes a sentence);
 *  4. refreshes the affected pages with `revalidatePath`.
 * The database functions behind the seam check the same role, the current status and write
 * the audit row, so a forged call still fails (System Design §6, §7).
 */
import { revalidatePath } from "next/cache";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/backend";
import { currentTime } from "@/lib/datetime";
import { rejectApplication, requestMissingDocuments, setApplicationDocumentVerified, shortlistApplication } from "@/lib/applications/review";
import { decideApplication, recordRoundResult, scheduleRound } from "@/lib/applications/rounds";
import {
  decisionNoteError,
  istDateTimeToMs,
  isRoundDuration,
  meetingLinkError,
  noteError,
  reapplyDateError,
  reasonError,
  roundWhenError,
} from "@/lib/applications/rules";
import { runDecision } from "@/lib/applications/runDecision";
import { FINAL_DECISIONS, type FinalDecision, type RoundKind, type RoundResult } from "@/lib/applications/types";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";

const NO_PERMISSION: ActionResult = { ok: false, message: "You do not have permission to do this." };
const BAD_INPUT: ActionResult = { ok: false, message: "Something in the form is not valid. Refresh the page and try again." };

/** Refreshes the list (all tabs) and, when given, one application's detail page. */
function refresh(applicationId?: string) {
  revalidatePath(adminRoutes.applications());
  if (applicationId) revalidatePath(adminRoutes.application(applicationId));
}

/* ------------------------------------------------------------------ Application detail */

/** Shortlist: the startup moves to Selection rounds. */
export async function shortlistAction(applicationId: unknown): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  if (!isRecordId(applicationId)) return BAD_INPUT;

  const result = await runDecision("shortlistApplication", () => shortlistApplication(applicationId));
  refresh(applicationId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}

/** Request missing documents: at least one document; the note is optional (≤ 300 characters). */
export async function requestDocumentsAction(applicationId: unknown, documentIds: unknown, note: unknown): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  if (!isRecordId(applicationId)) return BAD_INPUT;
  // A list of 1 to 20 distinct, well-formed document ids.
  if (!Array.isArray(documentIds) || documentIds.length === 0) {
    return { ok: false, message: "Choose at least one document.", fieldErrors: { documents: "Choose at least one document." } };
  }
  if (documentIds.length > 20 || !documentIds.every(isRecordId) || new Set(documentIds).size !== documentIds.length) return BAD_INPUT;
  const noteProblem = noteError(note);
  if (noteProblem) return { ok: false, message: noteProblem, fieldErrors: { note: noteProblem } };
  const cleanNote = typeof note === "string" ? note.trim() : "";

  const result = await runDecision("requestMissingDocuments", () => requestMissingDocuments(applicationId, documentIds as string[], cleanNote));
  refresh(applicationId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}

/** Reject an application: a reason is required (PRD §8); the startup sees it. */
export async function rejectApplicationAction(applicationId: unknown, reason: unknown): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  if (!isRecordId(applicationId)) return BAD_INPUT;
  const problem = reasonError(reason, "Enter a reason.");
  if (problem) return { ok: false, message: problem, fieldErrors: { reason: problem } };

  const result = await runDecision("rejectApplication", () => rejectApplication(applicationId, (reason as string).trim()));
  refresh(applicationId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}

/** "Mark verified" tick on one uploaded document (tick or untick). */
export async function setDocumentVerifiedAction(applicationId: unknown, documentId: unknown, verified: unknown): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  if (!isRecordId(applicationId) || !isRecordId(documentId) || typeof verified !== "boolean") return BAD_INPUT;

  const result = await runDecision("setApplicationDocumentVerified", () => setApplicationDocumentVerified(applicationId, documentId, verified));
  refresh(applicationId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}

/* ------------------------------------------------------------------ Selection rounds */

const isRoundKind = (value: unknown): value is RoundKind => value === "primary" || value === "secondary";

/**
 * Schedule a round (pop-up 12a): date + time typed as IST, must be in the future (checked
 * against the server clock); duration 30 / 45 / 60; meeting link optional but https://.
 */
export async function scheduleRoundAction(input: {
  applicationId: unknown;
  round: unknown;
  date: unknown;
  time: unknown;
  durationMin: unknown;
  meetingLink: unknown;
}): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  if (!isRecordId(input.applicationId) || !isRoundKind(input.round) || !isRoundDuration(input.durationMin)) return BAD_INPUT;

  const fieldErrors: Record<string, string> = {};
  const whenProblem = roundWhenError(input.date, input.time, currentTime());
  if (whenProblem) fieldErrors.when = whenProblem;
  const linkProblem = meetingLinkError(typeof input.meetingLink === "string" ? input.meetingLink.trim() : input.meetingLink);
  if (linkProblem) fieldErrors.meetingLink = linkProblem;
  const startsAt = istDateTimeToMs(input.date, input.time);
  if (whenProblem || linkProblem || startsAt === null) {
    return { ok: false, message: whenProblem ?? linkProblem ?? "Choose a date and time.", fieldErrors };
  }

  const link = typeof input.meetingLink === "string" && input.meetingLink.trim() !== "" ? input.meetingLink.trim() : null;
  const applicationId = input.applicationId;
  const round = input.round;
  const durationMin = input.durationMin;
  const result = await runDecision("scheduleRound", () => scheduleRound({ applicationId, round, startsAt, durationMin, meetingLink: link }));
  refresh(applicationId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}

/** Record a round result (pop-up 12b): qualified / not qualified + optional note. */
export async function recordRoundResultAction(input: { applicationId: unknown; round: unknown; result: unknown; note: unknown }): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  const isResult = (value: unknown): value is RoundResult => value === "qualified" || value === "not_qualified";
  if (!isRecordId(input.applicationId) || !isRoundKind(input.round) || !isResult(input.result)) return BAD_INPUT;
  const noteProblem = noteError(input.note);
  if (noteProblem) return { ok: false, message: noteProblem, fieldErrors: { note: noteProblem } };

  const applicationId = input.applicationId;
  const round = input.round;
  const value = input.result;
  const note = typeof input.note === "string" ? input.note.trim() : "";
  const result = await runDecision("recordRoundResult", () => recordRoundResult({ applicationId, round, result: value, note }));
  refresh(applicationId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}

/* ------------------------------------------------------------------ Final decision */

/**
 * Final decision (pop-up 13a / 13b). Not selected needs a reason and a "Can re-apply from"
 * date in the future (PRD §6.3, §8); the note is optional for Selected / Waitlisted.
 */
export async function decideApplicationAction(input: {
  applicationId: unknown;
  decision: unknown;
  note: unknown;
  reapplyDate: unknown;
}): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  const isDecision = (value: unknown): value is FinalDecision => (FINAL_DECISIONS as readonly unknown[]).includes(value);
  if (!isRecordId(input.applicationId) || !isDecision(input.decision)) return BAD_INPUT;

  const notSelected = input.decision === "not_selected";
  const fieldErrors: Record<string, string> = {};
  const noteProblem = notSelected ? reasonError(input.note, "Add a reason for Not selected.") : decisionNoteError(input.note);
  if (noteProblem) fieldErrors.note = noteProblem;
  const now = currentTime();
  const dateProblem = notSelected ? reapplyDateError(input.reapplyDate, now) : null;
  if (dateProblem) fieldErrors.reapplyDate = dateProblem;
  if (noteProblem || dateProblem) return { ok: false, message: noteProblem ?? dateProblem ?? "", fieldErrors };

  const applicationId = input.applicationId;
  const decision = input.decision;
  const note = typeof input.note === "string" ? input.note.trim() : "";
  const reapplyFrom = notSelected ? istDateTimeToMs(input.reapplyDate, "00:00") : null;
  const result = await runDecision("decideApplication", () => decideApplication({ applicationId, decision, note, reapplyFrom }));
  refresh(applicationId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}
