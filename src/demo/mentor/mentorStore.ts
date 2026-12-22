/**
 * PROTOTYPE ONLY – remove before release
 *
 * What the demo Mentor saved in THIS browser (the prototype kept these in
 * localStorage). Production keeps all of this on the server.
 *
 * Browser code only. Call these from client components (inside an effect or
 * `useSyncExternalStore`), never from a Server Component: the server has no
 * localStorage and the first render would not match the browser's.
 */
import { readStored, writeStored } from "@/lib/storage";
import type { Interest, MentorSession } from "@/lib/mentor/types";

/** Keys used by the Mentor demo. */
export const MENTOR_KEYS = {
  sessionNotes: "mentor.sessionNotes", // { [sessionId]: { html, savedAt } }
  sentOffers: "mentor.interest.sent", //  [{ startupId, at, focus, note }]
  profile: "mentor.profile", //           the Profile page's saved fields
  sessionRequests: "mentor.sessionRequests", // { [sessionId]: { type, reason, note, at } }
  feedback: "mentor.feedback", //         { [sessionId]: { rating, comment, at } }
  withdrawnOffers: "mentor.interest.withdrawn", // [startupId, ...] offers the mentor withdrew
} as const;

type SavedNotes = Record<string, { html?: unknown; savedAt?: unknown }>;

/** Applies notes the mentor saved to the demo sessions (marks them "Notes added"). */
export function mergeSavedNotes(sessions: MentorSession[]): MentorSession[] {
  const saved = readStored<SavedNotes>(MENTOR_KEYS.sessionNotes, {});
  return sessions.map((session) => {
    const note = saved[session.id];
    if (!note || typeof note.html !== "string" || session.cancelled) return session;
    return {
      ...session,
      notes: true,
      notesHtml: note.html,
      notesSavedAt: typeof note.savedAt === "number" ? note.savedAt : session.notesSavedAt,
    };
  });
}

/** Saves the notes the mentor wrote for one session. */
export function saveSessionNotes(sessionId: string, html: string): number {
  const savedAt = Date.now();
  const saved = readStored<SavedNotes>(MENTOR_KEYS.sessionNotes, {});
  saved[sessionId] = { html, savedAt };
  if (!writeStored(MENTOR_KEYS.sessionNotes, saved)) throw new Error("Notes could not be saved"); // storage blocked or full
  return savedAt;
}

/** Adds the offers sent from the "Offer to mentor" pop-up. A new offer replaces an older one for the same startup. */
export function mergeSentOffers(interests: Interest[], stored: unknown = readStored<unknown>(MENTOR_KEYS.sentOffers, null)): Interest[] {
  if (!Array.isArray(stored)) return interests;
  let result = [...interests];
  for (const offer of stored) {
    if (!offer || typeof offer.startupId !== "string" || typeof offer.at !== "number") continue; // ignore anything malformed
    result = result.filter((i) => i.startupId !== offer.startupId);
    result.push({
      startupId: offer.startupId,
      status: "sent",
      at: offer.at,
      focus: Array.isArray(offer.focus) ? offer.focus.slice(0, 3).map(String) : [],
      note: typeof offer.note === "string" ? offer.note.slice(0, 500) : "",
    });
  }
  return result;
}

/** Saves a new offer to mentor. */
export function saveSentOffer(offer: { startupId: string; at: number; focus: string[]; note: string }): void {
  const stored = readStored<unknown>(MENTOR_KEYS.sentOffers, []);
  const list = Array.isArray(stored) ? stored.filter((o) => !(o && o.startupId === offer.startupId)) : [];
  writeStored(MENTOR_KEYS.sentOffers, [...list, offer]);
  // A new offer cancels an earlier withdrawal of the same startup.
  const withdrawn = readStored<unknown>(MENTOR_KEYS.withdrawnOffers, []);
  if (Array.isArray(withdrawn)) writeStored(MENTOR_KEYS.withdrawnOffers, withdrawn.filter((v) => v !== offer.startupId));
}

/** How many startups the mentor will mentor at once (Profile setting, 1 to 10, demo default 4). One source for every page. */
export function readCapacity(): number {
  return capacityFromProfile(readStored<{ startups?: unknown }>(MENTOR_KEYS.profile, {}));
}

/** The same number worked out from an already-read profile (for screens that follow storage changes). */
export function capacityFromProfile(profile: { startups?: unknown }): number {
  const n = Number(profile.startups) || 4;
  return Math.min(10, Math.max(1, Math.round(n)));
}

/** A request the mentor sent to AmpliNxt about one session (a new time, or cancelling it). */
export interface SessionRequest {
  type: "reschedule" | "cancel";
  reason: string;
  note: string;
  at: number;
}

/** Saves a request for one session (a newer one replaces an older one). */
export function saveSessionRequest(sessionId: string, request: SessionRequest): void {
  const saved = readStored<Record<string, SessionRequest>>(MENTOR_KEYS.sessionRequests, {});
  writeStored(MENTOR_KEYS.sessionRequests, { ...saved, [sessionId]: request });
}

/** Removes the request for one session (the mentor withdrew it). */
export function removeSessionRequest(sessionId: string): void {
  const saved = readStored<Record<string, SessionRequest>>(MENTOR_KEYS.sessionRequests, {});
  const { [sessionId]: _removed, ...rest } = saved;
  void _removed;
  writeStored(MENTOR_KEYS.sessionRequests, rest);
}

/** The rating and comment the mentor gave for one session. */
export interface SessionFeedback {
  rating: number;
  comment: string;
  at: number;
}

/** Applies a rating the mentor saved to the demo session (keeps the demo rating when none was saved). */
export function mergeSavedFeedback(session: MentorSession): MentorSession {
  const saved = readStored<Record<string, Partial<SessionFeedback>>>(MENTOR_KEYS.feedback, {})[session.id];
  if (!saved || typeof saved.rating !== "number" || saved.rating < 1 || saved.rating > 5) return session;
  return { ...session, mentorFeedback: { rating: saved.rating, comment: typeof saved.comment === "string" ? saved.comment : "", at: typeof saved.at === "number" ? saved.at : 0 } };
}

/** Saves the mentor's rating of the startup for one session. Throws when the browser cannot keep it. */
export function saveSessionFeedback(sessionId: string, feedback: SessionFeedback): void {
  const saved = readStored<Record<string, SessionFeedback>>(MENTOR_KEYS.feedback, {});
  if (!writeStored(MENTOR_KEYS.feedback, { ...saved, [sessionId]: feedback })) throw new Error("Rating could not be saved");
}

/** Remembers that the mentor withdrew an offer to mentor a startup. */
export function saveWithdrawnOffer(startupId: string): void {
  const stored = readStored<unknown>(MENTOR_KEYS.withdrawnOffers, []);
  const list = Array.isArray(stored) ? stored.filter((v): v is string => typeof v === "string") : [];
  if (!list.includes(startupId)) writeStored(MENTOR_KEYS.withdrawnOffers, [...list, startupId]);
  // The offer itself is dropped too, so sending a new one later starts clean.
  const sent = readStored<unknown>(MENTOR_KEYS.sentOffers, []);
  if (Array.isArray(sent)) writeStored(MENTOR_KEYS.sentOffers, sent.filter((o) => !(o && o.startupId === startupId)));
}
