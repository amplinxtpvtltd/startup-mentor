/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake Boot Camp sessions, ported from code/startup/boot-camp.html. Dates are
 * relative to today so the screen never looks out of date; names are fictional.
 * b1 and b2 match the boot camp sessions on the onboarded dashboard.
 *
 * What the demo startup chose (register / waitlist) is kept in browser storage
 * under "aeco.bootcamp.choices". Production keeps registrations on the server.
 */
import { istAt } from "@/lib/datetime";
import type { BootCampData, UpcomingSession } from "@/lib/startup/bootcamp";
import { readStored, writeStored } from "@/lib/storage";

export const CHOICES_KEY = "bootcamp.choices";
/** What the demo startup chose per session id. */
export type SessionChoices = Record<string, "registered" | "waitlist">;
/** An empty choice list (a constant, so it is a stable value for `useStoredValue`). */
export const NO_CHOICES: SessionChoices = {};

/** Fake sessions. `now` makes the dates relative to today. */
export function buildDemoBootCamp(now: number): BootCampData {
  const link = (id: string) => `https://meet.example.com/aeco-bootcamp-${id}`; // example link only
  return {
    preparedAt: now,
    upcoming: [
      { id: "g1", title: "Go-to-market for ConTech startups", speaker: "Sanjana Kulkarni", role: "Growth advisor", at: istAt(1, 10, 0, now), minutes: 90, seatsLeft: 18, capacity: 30, status: "open", joinUrl: link("g1") },
      { id: "b1", title: "Unit economics and pricing for ConTech", speaker: "Meera Iyer", role: "Finance mentor", at: istAt(2, 15, 0, now), minutes: 90, seatsLeft: 6, capacity: 30, status: "registered", joinUrl: link("b1") },
      { id: "s1", title: "Site safety for field robotics pilots", speaker: "Imran Shaikh", role: "Safety engineer", at: istAt(4, 11, 30, now), minutes: 90, seatsLeft: 0, capacity: 25, status: "full", joinUrl: link("s1") },
      { id: "b2", title: "Pilot agreements with site partners", speaker: "Kavita Rao", role: "Legal advisor", at: istAt(8, 14, 0, now), minutes: 90, seatsLeft: 11, capacity: 30, status: "registered", joinUrl: link("b2") },
      { id: "r1", title: "Raising your first institutional round", speaker: "Deepa Nair", role: "Venture advisor", at: istAt(10, 16, 0, now), minutes: 90, seatsLeft: 9, capacity: 25, status: "open", joinUrl: link("r1") },
      { id: "d1", title: "BIM data handover for contractors", speaker: "Rohan Gupta", role: "BIM consultant", at: istAt(13, 15, 0, now), minutes: 60, seatsLeft: 22, capacity: 30, status: "open", joinUrl: link("d1") },
    ],
    past: [
      { id: "p1", title: "Customer discovery on live sites", speaker: "Sanjana Kulkarni", role: "Growth advisor", at: istAt(-18, 15, 0, now), minutes: 90, attended: true },
      { id: "p2", title: "Building a ConTech sales pipeline", speaker: "Deepa Nair", role: "Venture advisor", at: istAt(-12, 11, 0, now), minutes: 90, attended: true },
      { id: "p3", title: "Data privacy basics for site apps", speaker: "Kavita Rao", role: "Legal advisor", at: istAt(-8, 16, 0, now), minutes: 60, attended: false },
      { id: "p4", title: "Pitching to large contractors", speaker: "Meera Iyer", role: "Finance mentor", at: istAt(-4, 15, 0, now), minutes: 90, attended: true },
    ],
  };
}

/** Applies what this browser saved: a registered open session takes a seat, a waitlisted full session shows "On waitlist". */
export function applyChoices(sessions: UpcomingSession[], choices: SessionChoices): UpcomingSession[] {
  return sessions.map((session) => {
    if (choices[session.id] === "registered" && session.status === "open") {
      return { ...session, status: "registered", seatsLeft: Math.max(0, session.seatsLeft - 1) };
    }
    if (choices[session.id] === "waitlist" && session.status === "full") return { ...session, status: "waitlist" };
    return session;
  });
}

function save(id: string, choice: "registered" | "waitlist"): void {
  writeStored(CHOICES_KEY, { ...readStored<SessionChoices>(CHOICES_KEY, {}), [id]: choice });
}
export const demoRegister = (id: string): void => save(id, "registered");
export const demoJoinWaitlist = (id: string): void => save(id, "waitlist");
