/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake mentoring sessions, ported from code/startup/mentoring-sessions.html. Dates are relative
 * to today; names are fictional. m1 / m2 use the same ids, titles and dates as the onboarded dashboard.
 *
 * The demo keeps the startup's requests and ratings in browser storage
 * ("aeco.mentoring.sessionRequests" and "aeco.mentoring.feedback"). Production keeps them on the server.
 */
import { istAt } from "@/lib/datetime";
import type { MentoringData, SessionFeedback, SessionRequest } from "@/lib/startup/mentoring";
import { readStored, writeStored } from "@/lib/storage";
import { MENTORS } from "./mentorsData";

export const REQUESTS_KEY = "mentoring.sessionRequests";
export const FEEDBACK_KEY = "mentoring.feedback";
export const NO_FEEDBACK: Record<string, SessionFeedback> = {};

export function buildDemoMentoring(now: number): MentoringData {
  return {
    preparedAt: now,
    mentors: MENTORS.map((m) => ({ id: m.id, name: m.name, title: m.title })),
    upcoming: [
      { id: "m1", mentorId: "rahul-desai", topic: "Product architecture review", at: istAt(4, 11, 30, now), minutes: 45, joinUrl: "https://meet.example.com/aeco-mentoring-m1" },
      { id: "m2", mentorId: "neha-joshi", topic: "Pitch deck review", at: istAt(11, 16, 30, now), minutes: 60, joinUrl: "https://meet.example.com/aeco-mentoring-m2" },
    ],
    past: [
      {
        id: "p-neha-1", mentorId: "neha-joshi", topic: "Fundraising plan and deck outline", at: istAt(-6, 16, 0, now), minutes: 60,
        notes: "We reviewed the fundraising timeline and the deck outline. The story is clear; the traction slide needs pilot numbers. Update the cap table before investor meetings and keep the pilot scope realistic.",
      },
      {
        id: "p-rahul-1", mentorId: "rahul-desai", topic: "Product architecture: first review", at: istAt(-12, 11, 0, now), minutes: 45,
        notes: "We walked through the current architecture and the BIM sync flow. Keep the core small, finish the safety checklist for the pilot site and upload the pending compliance document.",
      },
    ],
    // AmpliNxt reviews each request. 'pending' = waiting; 'rejected' shows AmpliNxt's reason.
    requests: [
      { id: "r-demo-1", mentorId: "rahul-desai", agenda: "Plan the move from pilot to a paid rollout.", status: "pending", sentAt: istAt(-1, 10, 0, now) },
      { id: "r-demo-2", mentorId: "neha-joshi", agenda: "Mock investor Q&A before the next round.", status: "rejected", reason: "Neha has no free hours this month. Please request again after the 15th.", sentAt: istAt(-5, 12, 0, now) },
    ],
    feedback: {},
  };
}

/** The saved request list of this browser (null = nothing saved: the page uses the server's list). */
const savedRequests = (): SessionRequest[] | null => readStored<SessionRequest[] | null>(REQUESTS_KEY, null);

/** Current requests: what this browser saved, else the demo list. */
function currentRequests(): SessionRequest[] {
  return savedRequests() ?? buildDemoMentoring(Date.now()).requests;
}

export function demoSendRequest(mentorId: string, agenda: string): void {
  const now = Date.now();
  writeStored(REQUESTS_KEY, [{ id: `r-${now}`, mentorId, agenda, status: "pending", sentAt: now } satisfies SessionRequest, ...currentRequests()]);
}

export function demoWithdrawRequest(id: string): void {
  writeStored(REQUESTS_KEY, currentRequests().filter((r) => r.id !== id));
}

export function demoSubmitFeedback(sessionId: string, input: { stars: number; text: string }): void {
  writeStored(FEEDBACK_KEY, { ...readStored<Record<string, SessionFeedback>>(FEEDBACK_KEY, {}), [sessionId]: { ...input, at: Date.now() } });
}

