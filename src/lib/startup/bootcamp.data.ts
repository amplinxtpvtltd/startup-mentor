/**
 * Loads the Boot Camp page (Startup PRD S-12) on the server, from the view
 * `my_bootcamp_sessions`: published sessions only, and only for an ONBOARDED startup.
 */
import { createClient } from "@/lib/supabase/server";
import { toMs } from "@/lib/supabase/values";
import { sessionEnd, type BootCampData, type SessionStatus } from "./bootcamp";

export async function getBootCamp(): Promise<BootCampData> {
  const supabase = await createClient();
  const preparedAt = Date.now();

  const { data, error } = await supabase
    .from("my_bootcamp_sessions")
    .select("id, title, speaker, role, starts_at, duration_minutes, capacity, seats_left, my_status, meeting_link, attended, has_slides")
    .order("starts_at");
  if (error) throw error;

  const rows = (data ?? []).map((row) => ({
    row,
    base: {
      id: row.id as string,
      title: row.title as string,
      speaker: row.speaker ?? "Speaker to be announced",
      role: row.role ?? "",
      at: toMs(row.starts_at),
      minutes: row.duration_minutes as number,
    },
  }));

  return {
    preparedAt,
    upcoming: rows
      .filter(({ base }) => sessionEnd(base) >= preparedAt)
      .map(({ row, base }) => ({
        ...base,
        seatsLeft: row.seats_left,
        capacity: row.capacity,
        status: row.my_status as SessionStatus,
        joinUrl: row.meeting_link ?? "",
      })),
    // Past: only sessions this startup had a seat in, newest first.
    past: rows
      .filter(({ row, base }) => sessionEnd(base) < preparedAt && row.my_status === "registered")
      .map(({ row, base }) => ({ ...base, attended: row.attended === true, hasSlides: row.has_slides === true }))
      .reverse(),
  };
}
