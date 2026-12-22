"use client";

/**
 * PROTOTYPE ONLY – remove before release
 *
 * The startup's mentor connections: what the server sent, with the changes this browser
 * saved on top (a withdrawn or new request). Production: the server sends the final list and
 * screens refresh after a change. Delete this hook.
 */
import { useMemo } from "react";
import type { MentorRequest } from "@/lib/startup/mentorTypes";
import { useStoredValue } from "@/lib/useStoredValue";

/** Key used by `saveMentorRequest` (see mentorsData.ts). */
const REQUESTS_KEY = "mentors.requests";
const NO_CHANGES: Record<string, MentorRequest | null> = {};

export function useMentorConnections(serverConnections: Record<string, MentorRequest>): Record<string, MentorRequest> {
  const changes = useStoredValue(REQUESTS_KEY, NO_CHANGES);
  return useMemo(() => {
    const result = { ...serverConnections };
    for (const [id, change] of Object.entries(changes)) {
      if (change === null) delete result[id];
      else result[id] = change;
    }
    return result;
  }, [serverConnections, changes]);
}
