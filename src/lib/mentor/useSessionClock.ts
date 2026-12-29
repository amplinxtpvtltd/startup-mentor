"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MINUTE } from "@/lib/datetime";
import type { MentorSession } from "@/lib/mentor/types";

/** Join turns on, and the server starts sending the meeting link, this long before the start (PRD M-16, M-19). */
export const JOIN_EARLY = 15 * MINUTE;
const TICK_MS = 30_000;

/**
 * The clock of the pages that list sessions: refreshed every 30 seconds, so "Starts in N min" and Join stay right.
 *
 * The meeting link is not in the page before Join opens. When it opens while the page is showing, the page asks the
 * server for its data again (at most once per tick) and the link arrives.
 */
export function useSessionClock(serverNow: number, sessions: MentorSession[]): number {
  const router = useRouter();
  const [now, setNow] = useState(serverNow);
  const latest = useRef(sessions);
  useEffect(() => {
    latest.current = sessions;
  }, [sessions]);

  useEffect(() => {
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      const linkIsDue = latest.current.some((s) => !s.cancelled && s.linkAdded && !s.link && time >= s.start - JOIN_EARLY && time < s.start + s.minutes * MINUTE);
      if (linkIsDue) router.refresh();
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [router]);
  return now;
}
