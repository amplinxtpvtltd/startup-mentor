import { prefersStill } from "./motionSettings";

/**
 * Tells the next page that something important just happened, so it can play its scene (NightScene) once.
 * Kept in memory only: a refresh or a later visit never plays it again.
 */
const MAX_WAIT = 60_000; // ms, enough for a slow network
let happened: { name: "submitted"; at: number } | null = null;

export function announceMoment(name: "submitted"): void {
  happened = { name, at: performance.now() };
}
/** Read while the page renders, so it does not change anything. `clearMoment` ends it. */
export function momentWaiting(name: "submitted"): boolean {
  return happened?.name === name && performance.now() - happened.at < MAX_WAIT && !prefersStill();
}
export function clearMoment(): void {
  happened = null;
}
