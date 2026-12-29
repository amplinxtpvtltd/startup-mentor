/**
 * Boot Camp rules shared by the browser form and the server actions (pure functions, no React).
 *
 * The browser uses them for fast feedback only. The server action runs the SAME checks again,
 * and the database function checks them a third time (PRD §8), because the browser can be skipped.
 */
import { formatDayDate, formatTime, IST_OFFSET } from "@/lib/datetime";
import { isOptionalHttpsUrl } from "@/lib/safeUrl";
import type { BootcampDuration, BootcampSession } from "@/lib/bootcamp";

/** Shortest and longest topic allowed (the longest is the prototype's field). */
export const TOPIC_MIN = 3;
export const TOPIC_MAX = 80;
/** Speaker name and role: optional, but 2 to 80 characters when given. */
export const SPEAKER_MIN = 2;
export const SPEAKER_MAX = 80;
/** Most seats one session can have (the database refuses more). */
export const SEATS_MAX = 1000;
/** Longest meeting link allowed. */
export const LINK_MAX = 200;
/** Durations offered in the pop-up, in minutes. */
export const DURATIONS: readonly BootcampDuration[] = [30, 45, 60, 90];

/** Draft = not published · Published = visible, not started · Completed = start time has passed. */
export type BootcampStatus = "draft" | "published" | "completed";

/** Works out the status the way the prototype does (published flag + start time). */
export function bootcampStatus(session: Pick<BootcampSession, "published" | "startsAt">, now: number): BootcampStatus {
  if (!session.published) return "draft";
  return session.startsAt <= now ? "completed" : "published";
}

/** "Mon, 14 Dec 2026 · 4:00 PM IST" — the "When" column. */
export function formatWhen(ms: number): string {
  return `${formatDayDate(ms)} · ${formatTime(ms)} IST`;
}

/** Today's date in IST as "YYYY-MM-DD" (the `min` of the date field). */
export function istDateInput(now: number): string {
  return new Date(now + IST_OFFSET).toISOString().slice(0, 10);
}

/**
 * Turns the form's IST date ("2026-12-30") and time ("16:00") into a UTC ms number.
 * Returns null when either value is not a real date / time.
 */
export function istToUtc(date: string, time: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [year, month, day, hour, minute] = [d[1], d[2], d[3], t[1], t[2]].map(Number) as [number, number, number, number, number];
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const utc = Date.UTC(year, month - 1, day, hour, minute);
  // Reject dates that roll over (31 Feb becomes 3 Mar in Date.UTC).
  if (new Date(utc).getUTCDate() !== day) return null;
  return utc - IST_OFFSET;
}

/** The fields of the Create session form, as typed. */
export interface CreateSessionInput {
  topic: string;
  date: string;
  time: string;
  duration: number;
  /** Number of seats, as typed. */
  seats: string;
  speaker: string;
  speakerRole: string;
  link: string;
  publish: boolean;
}

export type CreateSessionField = "topic" | "speaker" | "speakerRole" | "date" | "time" | "duration" | "seats" | "link";

/**
 * Checks the Create session form. Returns one message per wrong field (empty object = valid).
 * Rules (PRD §6.5, §8): topic required · date required and not in the past · time required and
 * still ahead · duration from the list · seats a whole number (startups see "12 seats left", Startup PRD
 * S-12) · speaker optional · link optional but https:// when given.
 */
export function checkCreateSession(input: CreateSessionInput, now: number): Partial<Record<CreateSessionField, string>> {
  const errors: Partial<Record<CreateSessionField, string>> = {};
  const topic = input.topic.trim();
  if (!topic) errors.topic = "Enter a topic.";
  else if (topic.length < TOPIC_MIN) errors.topic = `Use at least ${TOPIC_MIN} characters.`;
  else if (topic.length > TOPIC_MAX) errors.topic = `Keep the topic under ${TOPIC_MAX} characters.`;

  if (!input.date) errors.date = "Choose a date.";
  else if (input.date < istDateInput(now)) errors.date = "Choose today or a later date.";

  if (!input.time) errors.time = "Choose a time.";
  else if (!errors.date) {
    const startsAt = istToUtc(input.date, input.time);
    if (startsAt === null) errors.date = "Choose a valid date.";
    else if (startsAt <= now) errors.time = "Choose a time that has not passed.";
  }

  for (const key of ["speaker", "speakerRole"] as const) {
    const text = input[key].trim();
    if (text && (text.length < SPEAKER_MIN || text.length > SPEAKER_MAX)) errors[key] = `Use ${SPEAKER_MIN} to ${SPEAKER_MAX} characters.`;
  }

  const seats = input.seats.trim();
  if (!seats) errors.seats = "Enter the number of seats.";
  else if (!/^\d+$/.test(seats) || Number(seats) < 1 || Number(seats) > SEATS_MAX) errors.seats = `Enter a whole number from 1 to ${SEATS_MAX}.`;

  if (!DURATIONS.includes(input.duration as BootcampDuration)) errors.duration = "Choose a duration.";

  const link = input.link.trim();
  if (link.length > LINK_MAX) errors.link = `Keep the link under ${LINK_MAX} characters.`;
  else if (!isOptionalHttpsUrl(link)) errors.link = "Enter a link that starts with https://";
  return errors;
}

/** "today", "1 day ago", "5 days ago" (IST calendar days, as in the prototype). */
export function daysAgoLabel(days: number): string {
  if (days <= 0) return "today";
  return days === 1 ? "1 day ago" : `${days} days ago`;
}
