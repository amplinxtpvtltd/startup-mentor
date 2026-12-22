/**
 * PROTOTYPE ONLY – remove before release
 *
 * Builds the fake signed-in session for the Startup and Mentor portals, and
 * keeps the demo's "read notifications" in this browser.
 *
 * Production: the server sends the real `PortalSession` (identity, access
 * state, notifications) for the signed-in person. This file is deleted.
 */
import type { Role } from "@/lib/auth/role";
import type { PortalSession, PortalUser } from "@/lib/portal/types";
import { readStored, writeStored } from "@/lib/storage";
import { buildMentorDemo, type MentorDemoFlag } from "./mentor/demoData";
import {
  accessFromLevel,
  buildStartupNotifications,
  readDemoLevel,
  readOnboardingVerified,
  type DemoLevel,
} from "./startup/demoState";

/** The fake founder (fictional). */
export const DEMO_STARTUP_USER: PortalUser = {
  fullName: "Priya Sharma",
  firstName: "Priya",
  initials: "PS",
  email: "priya.sharma@example.com",
  subtitle: "Founder",
  startupName: "BuildMatrix AI",
};

/** The fake mentor (fictional). */
export const DEMO_MENTOR_USER: PortalUser = {
  fullName: "Anil Mehta",
  firstName: "Anil",
  initials: "AM",
  email: "anil.mehta@example.com",
  subtitle: "Director, Precast Solutions",
};

/** Sample text in the Support box so it is not empty on first open. */
export const DEMO_SUPPORT_MESSAGE =
  "Hi, I signed the Terms & Conditions but my scanner saves each page as a separate file. Can I merge them into one PDF before uploading?";

/** What decides the demo session (read from the browser by `DemoPortalSession`). */
export interface DemoSessionInput {
  role: Role;
  /** Startup: the unlock switch level and whether the onboarding documents were verified. */
  level: DemoLevel;
  verified: boolean;
  /** Mentor: true on the "association ended" page. */
  mentorEnded: boolean;
  /** Mentor: the `?demo=` switch of the page (term-ending, empty, no-link). */
  flag: MentorDemoFlag;
}

/** Key of the saved "read" ids. Startup splits "onboarded" from "review" like the prototype. */
function readKey(role: Role): string {
  if (role === "mentor") return "mentor.notifs.read";
  return `notifications.read.${accessFromLevel(readDemoLevel(), readOnboardingVerified()) === "ONBOARDED" ? "onboarded" : "review"}`;
}

/** Remembers which notifications were read (demo: this browser only). */
export function saveReadNotifications(role: Role, ids: string[]): void {
  writeStored(readKey(role), ids);
}

/** Builds the fake session. Notifications are marked read when the browser remembers it. */
export function buildDemoSession(input: DemoSessionInput, now: number = Date.now()): PortalSession {
  if (input.role === "mentor") {
    const demo = buildMentorDemo(now, input.flag);
    const saved = readStored<string[] | null>(readKey("mentor"), null);
    return {
      role: "mentor",
      user: DEMO_MENTOR_USER,
      access: input.mentorEnded ? "ended" : "active",
      notifications: Array.isArray(saved)
        ? demo.notifications.map((n) => ({ ...n, read: saved.includes(n.id) }))
        : demo.notifications,
    };
  }

  const access = accessFromLevel(input.level, input.verified);
  const notifications = buildStartupNotifications(access, now);
  const saved = readStored<string[] | null>(readKey("startup"), null);
  return {
    role: "startup",
    user: DEMO_STARTUP_USER,
    access,
    notifications: Array.isArray(saved) ? notifications.map((n) => ({ ...n, read: saved.includes(n.id) })) : notifications,
  };
}
