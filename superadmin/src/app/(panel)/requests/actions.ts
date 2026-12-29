"use server";

/**
 * Requests: server actions for the request detail page (SA-02 to SA-04).
 *
 * Every action:
 *  1. checks the role first (`requireSection` + `canEdit`, PRD §4.2);
 *  2. re-checks every input here, because the browser checks can be skipped (PRD §8);
 *  3. looks the request up on the server (never trusts the kind or state the browser
 *     sent) and refuses when it is no longer pending;
 *  4. calls the database function through `safeAction`; the database repeats the role,
 *     state and capacity checks atomically and writes the audit row (PRD §9);
 *  5. refreshes the detail page, the inbox and the dashboard (`revalidatePath`).
 */
import { revalidatePath } from "next/cache";
import { checkLink, checkReject, checkSchedule, needsSchedule, type ScheduleInput } from "@/components/requests/rules";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { safeAction, type ActionResult } from "@/lib/backend";
import { currentTime } from "@/lib/datetime";
import { isRecordId } from "@/lib/ids";
import { acceptRequest, getRequest, rejectRequest, setMeetingLink, type DecisionOutcome, type RequestDetail } from "@/lib/requests";
import { adminRoutes } from "@/lib/routes";

const NO_PERMISSION = "You do not have permission to do this.";

/** Plain string from an unknown field (the browser can send anything). */
function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Drops empty entries so the result fits `ActionResult.fieldErrors` (field → message). */
function fieldErrors(errors: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, message] of Object.entries(errors)) if (message) out[key] = message;
  return out;
}

/** Short, safe message for each database outcome. */
function outcomeMessage(outcome: Exclude<DecisionOutcome, "ok">): string {
  switch (outcome) {
    case "not_found":
      return "This request was not found.";
    case "already_decided":
      return "This request was already decided. Refresh to see the latest status.";
    case "mentor_full":
      return "This mentor has reached their maximum number of startups.";
    case "time_in_past":
      return "Choose a date and time in the future.";
    case "not_scheduled":
      return "This request has no upcoming session to add a link to.";
    case "not_active":
      return "The mentor, startup or investor of this request is no longer active, so it cannot be accepted. You can reject it.";
    case "session_started":
      return "This session has already started or was cancelled, so it can no longer be changed. You can reject the request.";
  }
}

/** Refresh every page that shows request data (detail, inbox with its tab counts, dashboard). */
function refresh(id: string): void {
  revalidatePath(adminRoutes.request(id));
  revalidatePath(adminRoutes.requests());
  revalidatePath(adminRoutes.dashboard);
}

/**
 * Loads a request for a decision. Returns the request, or a ready error result.
 * Wrapped in `safeAction` so a backend failure becomes the generic message.
 */
async function loadForDecision(id: unknown): Promise<{ request: RequestDetail } | { error: ActionResult<never> }> {
  if (!isRecordId(id)) return { error: { ok: false, message: "This request was not found." } };
  const found = await safeAction("getRequest", () => getRequest(id));
  if (!found.ok) return { error: found };
  if (!found.data) return { error: { ok: false, message: "This request was not found." } };
  return { request: found.data };
}

/** The mentor that accepting would also assign (first session or offer), or null. Capacity matters only then. */
function mentorToAssign(request: RequestDetail): { name: string; capacity: { assigned: number; max: number } } | null {
  if (request.kind === "offer_to_mentor") return request.mentor;
  if (request.kind === "session" && request.firstSession) return request.mentor;
  return null;
}

/**
 * Accept (SA-03). Sessions, intros and reschedules need a schedule; offers and cancels
 * are accepted straight away. Mentor capacity is checked here for a clear message and
 * again inside the database transaction (the real guard against two admins at once).
 */
export async function acceptRequestAction(input: {
  requestId: string;
  schedule: ScheduleInput | null;
}): Promise<ActionResult> {
  const session = await requireSection("requests");
  if (!canEdit(session.role, "requests")) return { ok: false, message: NO_PERMISSION };

  const loaded = await loadForDecision(input?.requestId);
  if ("error" in loaded) return loaded.error;
  const request = loaded.request;
  if (request.status !== "pending") return { ok: false, message: outcomeMessage("already_decided") };

  const mentor = mentorToAssign(request);
  if (mentor && mentor.capacity.assigned >= mentor.capacity.max) {
    return { ok: false, message: `${mentor.name} has reached the maximum of ${mentor.capacity.max} startups.` };
  }

  // Schedule: required for some kinds, ignored for the others.
  const change = request.kind === "reschedule_cancel" ? request.change : null;
  let meeting: ReturnType<typeof checkSchedule>["value"] = null;
  if (needsSchedule(request.kind, change)) {
    const raw = input?.schedule;
    const schedule: ScheduleInput = {
      date: str(raw?.date),
      time: str(raw?.time),
      duration: typeof raw?.duration === "number" ? raw.duration : NaN,
      link: str(raw?.link),
    };
    const checked = checkSchedule(schedule, currentTime());
    if (!checked.value) return { ok: false, message: "Check the highlighted fields.", fieldErrors: fieldErrors(checked.errors) };
    meeting = checked.value;
  }

  const saved = await safeAction("acceptRequest", () => acceptRequest(request.id, meeting));
  if (!saved.ok) return saved;
  if (saved.data !== "ok") return { ok: false, message: outcomeMessage(saved.data) };

  refresh(request.id);
  return { ok: true, data: undefined };
}

/** Reject (SA-04), or "Not this time" for offers. The sender sees the reason and note. */
export async function rejectRequestAction(input: {
  requestId: string;
  reason: string;
  note: string;
}): Promise<ActionResult> {
  const session = await requireSection("requests");
  if (!canEdit(session.role, "requests")) return { ok: false, message: NO_PERMISSION };

  const loaded = await loadForDecision(input?.requestId);
  if ("error" in loaded) return loaded.error;
  const request = loaded.request;
  if (request.status !== "pending") return { ok: false, message: outcomeMessage("already_decided") };

  const reason = str(input?.reason);
  const note = str(input?.note);
  const errors = checkReject(request.kind, reason, note);
  if (Object.keys(errors).length > 0) return { ok: false, message: "Check the highlighted fields.", fieldErrors: fieldErrors(errors) };

  const trimmed = note.trim();
  const saved = await safeAction("rejectRequest", () => rejectRequest(request.id, reason, trimmed === "" ? null : trimmed));
  if (!saved.ok) return saved;
  if (saved.data !== "ok") return { ok: false, message: outcomeMessage(saved.data) };

  refresh(request.id);
  return { ok: true, data: undefined };
}

/**
 * Add or change the meeting link after a request was accepted without one ("Link missing",
 * PRD §3). Only for accepted requests whose meeting has not started yet. Audited (PRD §9).
 */
export async function setMeetingLinkAction(input: { requestId: string; link: string }): Promise<ActionResult> {
  const session = await requireSection("requests");
  if (!canEdit(session.role, "requests")) return { ok: false, message: NO_PERMISSION };

  const loaded = await loadForDecision(input?.requestId);
  if ("error" in loaded) return loaded.error;
  const request = loaded.request;
  const meeting = request.decision?.meeting ?? null;
  if (request.status !== "accepted" || !meeting || meeting.startsAt <= currentTime()) {
    return { ok: false, message: outcomeMessage("not_scheduled") };
  }

  const checked = checkLink(str(input?.link));
  if (!checked.link) return { ok: false, message: "Check the highlighted fields.", fieldErrors: fieldErrors({ link: checked.error ?? undefined }) };
  const link = checked.link;

  const saved = await safeAction("setMeetingLink", () => setMeetingLink(request.id, link));
  if (!saved.ok) return saved;
  if (saved.data !== "ok") return { ok: false, message: outcomeMessage(saved.data) };

  refresh(request.id);
  return { ok: true, data: undefined };
}
