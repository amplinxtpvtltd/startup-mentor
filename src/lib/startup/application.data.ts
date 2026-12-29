/**
 * Loads the "Application & Selection" page (Startup PRD S-10) on the server.
 * Every query runs as the signed-in founder, so RLS returns only their own rows.
 */
import { createClient } from "@/lib/supabase/server";
import { toMs } from "@/lib/supabase/values";
import type { ApplicationData, ApplicationView, Decision, SelectionRound, TimelineStep } from "./application";

/** Words on the timeline for each application status. */
const STATUS_LABELS: Record<string, string> = {
  submitted: "Application submitted",
  under_review: "Under review",
  documents_requested: "Documents requested",
  shortlisted: "Shortlisted",
  selected: "Selected",
  waitlisted: "Waitlisted",
  not_selected: "Not selected",
  rejected: "Not selected",
  onboarded: "Onboarded",
};

/** The normal path. Steps not reached yet are shown greyed out after the current one. */
const NORMAL_PATH = [
  { statuses: ["under_review", "documents_requested"], label: "Under review" },
  { statuses: ["shortlisted"], label: "Shortlisted" },
  { statuses: ["selected", "waitlisted", "not_selected", "rejected"], label: "Final decision" },
  { statuses: ["onboarded"], label: "Onboarded" },
];
/** After these statuses nothing more is expected, so no greyed-out steps are shown. */
const CLOSED = ["not_selected", "rejected", "onboarded"];

const ROUND_NAMES = { primary: "Primary Round", secondary: "Secondary Round" } as const;
const RESULT_TEXT: Record<string, string> = { qualified: "Qualified", not_qualified: "Not qualified" };

export async function getApplication(): Promise<ApplicationData> {
  const supabase = await createClient();
  const now = Date.now();

  // The layout already sent anyone without a submitted application to the wizard.
  const { data: startup, error: startupError } = await supabase
    .from("startups")
    .select("id, ref_id, submitted_at, created_at, hq_city, hq_state, category, stage, funding")
    .single();
  if (startupError) throw startupError;

  // The newest application (a startup may apply again to a later cohort).
  const { data: application, error: applicationError } = await supabase
    .from("applications")
    .select("id, status, documents_note, reject_reason, decision, decision_reason, decided_at, reapply_at, updated_at")
    .eq("startup_id", startup.id)
    .order("submitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (applicationError) throw applicationError;

  const [documents, events, rounds] = await Promise.all([
    supabase.from("startup_documents").select("file_name").eq("startup_id", startup.id).not("file_name", "is", null),
    application
      ? supabase.from("application_events").select("status, at").eq("application_id", application.id).order("at").order("id")
      : { data: [], error: null },
    application
      ? supabase
          .from("my_selection_rounds")
          .select("id, round, status, starts_at, duration_minutes, meeting_link, result, result_note, attendance_confirmed_at")
          .eq("application_id", application.id)
      : { data: [], error: null },
  ]);
  for (const result of [documents, events, rounds]) if (result.error) throw result.error;

  // A rejected application has no decision date of its own: use the moment it got that status.
  const rejectedAt = (events.data ?? []).findLast((event) => event.status === "rejected")?.at;

  const view: ApplicationView = {
    timeline: buildTimeline(events.data ?? [], toMs(startup.created_at), application?.documents_note ?? undefined),
    documentsNote: application?.status === "documents_requested" ? (application.documents_note ?? undefined) : undefined,
    rounds: (["primary", "secondary"] as const).map((key) => toRound(key, (rounds.data ?? []).find((r) => r.round === key))),
    decision: toDecision(application, rejectedAt),
  };

  return {
    refId: startup.ref_id ?? "",
    submittedAt: toMs(startup.submitted_at),
    now,
    // The data is already this startup's real state, so every look of the page gets the same view.
    views: { pending: view, selected: view, onboarded: view },
    summary: {
      location: [startup.hq_city, startup.hq_state].filter(Boolean).join(", "),
      category: startup.category ?? "",
      stage: startup.stage ?? "",
      funding: startup.funding ?? "",
      documents: (documents.data ?? []).map((d) => String(d.file_name)),
    },
  };
}

/** Real status history first, then the steps still to come. */
function buildTimeline(events: { status: string; at: string }[], registeredAt: number, documentsNote?: string): TimelineStep[] {
  const steps: TimelineStep[] = [{ label: "Registered", at: registeredAt, state: "done" }];
  events.forEach((event, index) => {
    const last = index === events.length - 1;
    steps.push({
      label: STATUS_LABELS[event.status] ?? event.status,
      at: toMs(event.at),
      state: last && !CLOSED.includes(event.status) ? "current" : "done",
      note: last && event.status === "documents_requested" ? documentsNote : undefined,
    });
  });

  const current = events.at(-1)?.status ?? "submitted";
  if (!CLOSED.includes(current)) {
    const reached = NORMAL_PATH.findIndex((step) => step.statuses.includes(current));
    for (const step of NORMAL_PATH.slice(reached + 1)) steps.push({ label: step.label, state: "upcoming" });
  }
  return steps;
}

interface RoundRow {
  id: string;
  status: string;
  starts_at: string | null;
  duration_minutes: number | null;
  meeting_link: string | null;
  result: string | null;
  result_note: string | null;
  attendance_confirmed_at: string | null;
}

/** One round card. No row, or no date yet, shows as "not scheduled". */
function toRound(key: "primary" | "secondary", row: RoundRow | undefined): SelectionRound {
  const name = ROUND_NAMES[key];
  if (!row || row.status === "not_scheduled") return { id: row?.id ?? key, name, status: "not-scheduled" };
  const base = { id: row.id, name, start: toMs(row.starts_at), minutes: row.duration_minutes ?? undefined };
  if (row.status === "attended") {
    const text = row.result ? RESULT_TEXT[row.result] : "Attended. The result is not published yet";
    return { ...base, status: "result", result: row.result_note ? `${text}. ${row.result_note}` : text };
  }
  return { ...base, status: "scheduled", joinLink: row.meeting_link ?? undefined, confirmed: Boolean(row.attendance_confirmed_at) };
}

interface DecisionRow {
  status: string;
  reject_reason: string | null;
  decision: string | null;
  decision_reason: string | null;
  decided_at: string | null;
  reapply_at: string | null;
  updated_at: string;
}

/** The published decision. "Rejected" (before the final decision) is shown as "Not selected" with its reason. */
function toDecision(row: DecisionRow | null, rejectedAt: string | undefined): Decision | null {
  if (row?.status === "rejected") return { result: "not-selected", at: toMs(rejectedAt ?? row.updated_at), reason: row.reject_reason ?? undefined };
  if (!row?.decision) return null;
  const result = row.decision === "not_selected" ? "not-selected" : row.decision === "waitlisted" ? "waitlisted" : "selected";
  return { result, at: toMs(row.decided_at), reapplyAt: row.reapply_at ? toMs(row.reapply_at) : undefined, reason: row.decision_reason ?? undefined };
}
