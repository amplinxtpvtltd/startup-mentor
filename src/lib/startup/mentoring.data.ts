/**
 * Loads the Mentoring sessions page (Startup PRD S-15) on the server.
 * Every query runs as the signed-in founder: views and RLS return only this startup's rows.
 */
import { createClient } from "@/lib/supabase/server";
import { toMs } from "@/lib/supabase/values";
import type { MentoringData } from "./mentoring";

/** Turns the mentor's limited HTML notes into plain text (shown as text, so nothing can run in the page). */
function notesToText(html: string): string {
  return html
    .replace(/<li>/gi, "• ")
    .replace(/<br\s*\/?>|<\/(p|li|ul|ol)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function getMentoringSessions(): Promise<MentoringData> {
  const supabase = await createClient();
  const preparedAt = Date.now();

  const [mentors, sessions, notes, requests, ratings] = await Promise.all([
    supabase.from("mentor_directory").select("id, name, title").order("name"),
    supabase
      .from("startup_sessions")
      .select("id, mentor_id, topic, starts_at, duration_minutes, status, meeting_link")
      .neq("status", "cancelled")
      .order("starts_at"),
    supabase.from("session_notes").select("session_id, notes_html"),
    supabase
      .from("requests")
      .select("id, mentor_id, payload, status, reason, note, created_at")
      .eq("type", "session")
      .in("status", ["pending", "rejected"])
      .order("created_at", { ascending: false }),
    supabase.from("session_ratings").select("session_id, rating, comment, updated_at"),
  ]);
  for (const result of [mentors, sessions, notes, requests, ratings]) if (result.error) throw result.error;

  const notesBySession = new Map((notes.data ?? []).map((n) => [n.session_id, notesToText(n.notes_html)]));
  const all = (sessions.data ?? []).map((s) => ({
    id: s.id as string,
    mentorId: s.mentor_id as string,
    topic: s.topic as string,
    at: toMs(s.starts_at),
    minutes: s.duration_minutes as number,
    joinUrl: (s.meeting_link as string | null) ?? "",
    ended: s.status === "completed" || toMs(s.starts_at) + s.duration_minutes * 60_000 < preparedAt,
  }));

  return {
    preparedAt,
    mentors: (mentors.data ?? []).map((m) => ({ id: m.id, name: m.name, title: m.title ?? "" })),
    upcoming: all
      .filter((s) => !s.ended)
      .map(({ id, mentorId, topic, at, minutes, joinUrl }) => ({ id, mentorId, topic, at, minutes, joinUrl })),
    // Newest first.
    past: all
      .filter((s) => s.ended)
      .map(({ id, mentorId, topic, at, minutes }) => ({
        id, mentorId, topic, at, minutes,
        notes: notesBySession.get(id) ?? "Your mentor has not shared notes for this session yet.",
      }))
      .reverse(),
    requests: (requests.data ?? []).map((r) => ({
      id: r.id,
      mentorId: r.mentor_id,
      agenda: String((r.payload as { agenda?: string }).agenda ?? ""),
      status: r.status === "rejected" ? "rejected" : "pending",
      // AmpliNxt's reason and its note ("Other" says nothing without the note).
      reason: [r.reason, r.note].filter(Boolean).join(". ") || undefined,
      sentAt: toMs(r.created_at),
    })),
    feedback: Object.fromEntries(
      (ratings.data ?? []).map((r) => [r.session_id, { stars: r.rating, text: r.comment, at: toMs(r.updated_at) }]),
    ),
  };
}
