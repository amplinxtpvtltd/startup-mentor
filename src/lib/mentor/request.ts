import type { Assignment, MentorSession, MentorStartup, StartupProfile } from "@/lib/mentor/types";

/** What the request page shows. "withdrawn" = the startup withdrew its request (screen 18c). */
export type RequestStatus = Assignment["status"] | "withdrawn";

/** One assignment with its startup, one-page profile and the mentor's sessions with it. */
export interface RequestDetail {
  now: number;
  assignment: Assignment;
  startup: MentorStartup;
  profile: StartupProfile;
  sessions: MentorSession[];
  status: RequestStatus;
  /** When the startup withdrew (withdrawn only). */
  withdrawnAt?: number;
}
