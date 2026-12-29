/**
 * Selection rounds + Final decision tabs (SA-13, Superadmin PRD §6.3) — API seam. Server-only.
 *
 * Data: database functions `admin_*` (Super Admin and Reviewer only), which check the order of the
 * steps, notify the startup and write the audit row in one transaction; the email follows.
 *
 *  - The secondary round needs a qualified primary round. A booked round can be changed (date, or
 *    the meeting link added later); a new date asks the startup to confirm again.
 *  - The startup sees the meeting link only from 15 minutes before the start, so it is never in a
 *    notification or an email.
 *  - The final decision needs both rounds qualified. It is final, except Waitlisted, which can
 *    become Selected or Not selected later. Selected opens Onboarding.
 */
import { toMs } from "@/lib/supabase/result";
import { callDb, emailStartup, isUuid, type DecisionAnswer } from "./db";
import { ROUND_NAME } from "./display";
import { toIstDateInput } from "./rules";
import { PAGE_SIZE, type DecisionFilter, type FinalDecision, type FinalRow, type Outcome, type Page, type Round, type RoundKind, type RoundResult, type RoundRow } from "./types";

/** One `selection_rounds` row, as the database function returns it. */
interface RoundAnswer {
  status: "scheduled" | "attended";
  starts_at: string;
  duration_minutes: number;
  meeting_link: string | null;
  result: RoundResult | null;
  attendance_confirmed_at: string | null;
}

function toRound(r: RoundAnswer | null): Round | null {
  if (!r) return null;
  if (r.status === "attended") return { state: "attended", startsAt: toMs(r.starts_at), result: r.result ?? "not_qualified" };
  return { state: "scheduled", startsAt: toMs(r.starts_at), durationMin: r.duration_minutes, meetingLink: r.meeting_link, attendanceConfirmed: r.attendance_confirmed_at !== null };
}

/** Selection rounds of one cohort, paged on the server. */
export async function listSelectionRounds(filters: { cohortId?: string; q?: string; page: number }): Promise<Page<RoundRow>> {
  const page = await callDb<{ total: number; rows: { id: string; startup: string; founder: string | null; primary: RoundAnswer | null; secondary: RoundAnswer | null }[] }>(
    "admin_list_rounds",
    { p_cohort: isUuid(filters.cohortId) ? filters.cohortId : null, p_q: filters.q ?? null, p_page: filters.page, p_size: PAGE_SIZE },
  );
  return {
    total: page.total,
    rows: page.rows.map((r) => ({ applicationId: r.id, startupName: r.startup, founderName: r.founder ?? "", primary: toRound(r.primary), secondary: toRound(r.secondary) })),
  };
}

/** Books or changes the primary or secondary round. `startsAt` is ms UTC; `meetingLink` null = none yet. */
export async function scheduleRound(input: {
  applicationId: string;
  round: RoundKind;
  startsAt: number;
  durationMin: number;
  meetingLink: string | null;
}): Promise<Outcome> {
  if (!isUuid(input.applicationId)) return "not_found";
  const answer = await callDb<DecisionAnswer>("admin_schedule_round", {
    p_id: input.applicationId,
    p_round: input.round,
    p_starts_at: new Date(input.startsAt).toISOString(),
    p_minutes: input.durationMin,
    p_link: input.meetingLink,
  });
  // Only a new date is worth an email; a changed link or length is in the bell.
  if (answer.result === "ok" && answer.moved) {
    emailStartup(answer, {
      template: "round_scheduled",
      subject: `${ROUND_NAME[input.round]} round: date and time`,
      lines: [`The ${ROUND_NAME[input.round]} round for ${answer.startup}:`, answer.text ?? "", "The Join button opens in the portal 15 minutes before the start."],
      label: "Confirm attendance",
      path: "/startup/application#rounds",
    });
  }
  return answer.result;
}

/** Records the result of a held round, with an optional note for the startup. */
export async function recordRoundResult(input: { applicationId: string; round: RoundKind; result: RoundResult; note: string }): Promise<Outcome> {
  if (!isUuid(input.applicationId)) return "not_found";
  const answer = await callDb<DecisionAnswer>("admin_record_round_result", { p_id: input.applicationId, p_round: input.round, p_result: input.result, p_note: input.note });
  if (answer.result === "ok") {
    emailStartup(answer, {
      template: "round_result",
      subject: `${ROUND_NAME[input.round]} round: result`,
      lines: [`Result for ${answer.startup}:`, answer.text ?? ""],
      label: "View your application",
      path: "/startup/application#rounds",
    });
  }
  return answer.result;
}

/** Startups ready for (or with) a final decision, paged on the server. */
export async function listFinalDecisions(filters: {
  cohortId?: string;
  decision?: DecisionFilter;
  q?: string;
  page: number;
}): Promise<Page<FinalRow>> {
  const page = await callDb<{ total: number; rows: { id: string; startup: string; founder: string | null; cohort: string; decision: FinalDecision | null; decided_at: string | null }[] }>(
    "admin_list_final_decisions",
    { p_cohort: isUuid(filters.cohortId) ? filters.cohortId : null, p_decision: filters.decision ?? null, p_q: filters.q ?? null, p_page: filters.page, p_size: PAGE_SIZE },
  );
  return {
    total: page.total,
    rows: page.rows.map((r) => ({
      applicationId: r.id,
      startupName: r.startup,
      founderName: r.founder ?? "",
      cohortName: r.cohort,
      decision: r.decision && r.decided_at ? { value: r.decision, decidedAt: toMs(r.decided_at) } : null,
    })),
  };
}

/** Subject and button of the decision email. */
const DECISION_MAIL: Record<FinalDecision, { subject: string; label: string; path: string }> = {
  selected: { subject: "Congratulations, you are selected", label: "Start onboarding", path: "/startup/onboarding" },
  waitlisted: { subject: "You are on the waitlist", label: "View your application", path: "/startup/application#decision" },
  not_selected: { subject: "Your AECO Collective application", label: "View your application", path: "/startup/application#decision" },
};

/** Final decision. `reapplyFrom` (ms, IST start of day) only for Not selected. */
export async function decideApplication(input: {
  applicationId: string;
  decision: FinalDecision;
  note: string;
  reapplyFrom: number | null;
}): Promise<Outcome> {
  if (!isUuid(input.applicationId)) return "not_found";
  const answer = await callDb<DecisionAnswer>("admin_decide_application", {
    p_id: input.applicationId,
    p_decision: input.decision,
    p_note: input.note,
    p_reapply_on: input.reapplyFrom === null ? null : toIstDateInput(input.reapplyFrom), // the calendar day in India
  });
  if (answer.result === "ok") {
    const mail = DECISION_MAIL[input.decision];
    const first = { selected: `${answer.startup} is selected.`, waitlisted: `${answer.startup} is on the waitlist.`, not_selected: `${answer.startup} was not selected this time.` };
    emailStartup(answer, { template: `application_${input.decision}`, lines: [first[input.decision], answer.text ?? ""], ...mail });
  }
  return answer.result;
}
