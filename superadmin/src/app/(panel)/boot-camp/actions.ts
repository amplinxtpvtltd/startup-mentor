"use server";

/**
 * Boot Camp server actions (SA-15, Superadmin PRD §6.5): create a session, publish a draft, save attendance.
 *
 * Every action: (1) checks the role (Super Admin edits Boot Camp, PRD §4.2), (2) re-checks every input,
 * because anything sent from the browser can be changed, (3) calls the API seam through `safeAction`
 * (errors become a safe message; details stay in the server log), (4) refreshes the pages that show the data.
 * The database functions check the same rules again and write the audit row.
 */
import { revalidatePath } from "next/cache";
import { checkCreateSession, istToUtc, type CreateSessionInput } from "@/components/bootcamp/rules";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { safeAction, type ActionResult } from "@/lib/backend";
import { createBootcampSession, publishBootcampSession, saveBootcampAttendance, type AttendanceOutcome, type BootcampDuration, type PublishOutcome } from "@/lib/bootcamp";
import { currentTime } from "@/lib/datetime";
import { adminRoutes } from "@/lib/routes";
import { safeHttpsUrl } from "@/lib/safeUrl";

const NO_PERMISSION = "You do not have permission to do this.";
/** Upper bound on ids and on the attendance list, so a huge request is refused early. */
const ID_MAX = 64;
const ATTENDANCE_MAX = 1000;

/** Why "Publish" or "Save attendance" was refused, in words. */
const PUBLISH_REFUSED: Record<Exclude<PublishOutcome, "ok">, string> = {
  not_found: "This session was not found.",
  already_published: "This session is already published. Refresh the page.",
  already_started: "The start time has passed, so this session can no longer be published. Create a new one.",
};
const ATTENDANCE_REFUSED: Record<Exclude<AttendanceOutcome, "ok">, string> = {
  not_found: "This session was not found.",
  not_started: "Attendance can be marked once the session starts.",
  not_registered: "The list of registered startups has changed. Reload the page and try again.",
};

/** True for a non-empty id string of sane length (the database looks the id up). */
function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= ID_MAX;
}

/** Create session pop-up (19a). Published = onboarded startups are notified and can register. */
export async function createBootcampSessionAction(raw: CreateSessionInput): Promise<ActionResult<{ id: string; published: boolean }>> {
  const session = await requireSection("bootcamp");
  if (!canEdit(session.role, "bootcamp")) return { ok: false, message: NO_PERMISSION };

  // Rebuild the input from known fields with the right types (ignore anything extra).
  const input: CreateSessionInput = {
    topic: typeof raw?.topic === "string" ? raw.topic : "",
    date: typeof raw?.date === "string" ? raw.date : "",
    time: typeof raw?.time === "string" ? raw.time : "",
    duration: typeof raw?.duration === "number" ? raw.duration : Number.NaN,
    seats: typeof raw?.seats === "string" ? raw.seats : "",
    speaker: typeof raw?.speaker === "string" ? raw.speaker : "",
    speakerRole: typeof raw?.speakerRole === "string" ? raw.speakerRole : "",
    link: typeof raw?.link === "string" ? raw.link : "",
    publish: raw?.publish === true,
  };

  // Same rules as the form, with the server's clock (date and time must be in the future).
  const errors = checkCreateSession(input, currentTime());
  const startsAt = istToUtc(input.date, input.time);
  if (Object.keys(errors).length > 0 || startsAt === null) {
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: errors };
  }

  const link = input.link.trim();
  const result = await safeAction("createBootcampSession", () =>
    createBootcampSession({
      topic: input.topic.trim(),
      speakerName: input.speaker.trim() || null,
      speakerRole: input.speakerRole.trim() || null,
      startsAt,
      durationMinutes: input.duration as BootcampDuration,
      capacity: Number(input.seats.trim()),
      meetingLink: link ? safeHttpsUrl(link) : null,
      published: input.publish,
    }),
  );
  if (!result.ok) return result;

  revalidatePath(adminRoutes.bootCamp);
  return { ok: true, data: { id: result.data.id, published: input.publish } };
}

/** Publish a draft so onboarded startups can see it and register. */
export async function publishBootcampSessionAction(sessionId: string): Promise<ActionResult> {
  const session = await requireSection("bootcamp");
  if (!canEdit(session.role, "bootcamp")) return { ok: false, message: NO_PERMISSION };
  if (!isId(sessionId)) return { ok: false, message: "This session was not found." };

  // The database refuses a session that is already published or has already started.
  const result = await safeAction("publishBootcampSession", () => publishBootcampSession(sessionId));
  if (!result.ok) return result;
  if (result.data !== "ok") return { ok: false, message: PUBLISH_REFUSED[result.data] };

  revalidatePath(adminRoutes.bootCamp);
  revalidatePath(adminRoutes.bootCampAttendance(sessionId));
  return { ok: true, data: undefined };
}

/** Save attendance (Screen 20). The full list of ticks is sent each time. */
export async function saveBootcampAttendanceAction(
  sessionId: string,
  attendance: ReadonlyArray<{ startupId: string; attended: boolean }>,
): Promise<ActionResult<{ attended: number; total: number }>> {
  const session = await requireSection("bootcamp");
  if (!canEdit(session.role, "bootcamp")) return { ok: false, message: NO_PERMISSION };
  if (!isId(sessionId)) return { ok: false, message: "This session was not found." };

  // Shape check: a bounded list of { startupId, attended } with no repeated startup.
  if (!Array.isArray(attendance) || attendance.length === 0 || attendance.length > ATTENDANCE_MAX) {
    return { ok: false, message: "There is no attendance to save." };
  }
  const clean: { startupId: string; attended: boolean }[] = [];
  const seen = new Set<string>();
  for (const row of attendance) {
    if (!row || !isId(row.startupId) || typeof row.attended !== "boolean" || seen.has(row.startupId)) {
      return { ok: false, message: "The attendance list is not valid. Reload the page and try again." };
    }
    seen.add(row.startupId);
    clean.push({ startupId: row.startupId, attended: row.attended });
  }

  // The database checks that the session has started and that every startup is registered for it.
  const result = await safeAction("saveBootcampAttendance", () => saveBootcampAttendance(sessionId, clean));
  if (!result.ok) return result;
  if (result.data !== "ok") return { ok: false, message: ATTENDANCE_REFUSED[result.data] };

  revalidatePath(adminRoutes.bootCampAttendance(sessionId));
  revalidatePath(adminRoutes.bootCamp);
  return { ok: true, data: { attended: clean.filter((r) => r.attended).length, total: clean.length } };
}
