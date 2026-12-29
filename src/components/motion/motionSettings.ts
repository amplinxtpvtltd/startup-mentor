/** True when the device asks for less motion, or while rendering on the server. Every scripted animation checks this first. */
export const prefersStill = () => typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Progress (0 to 1) of one part of a timeline that runs from second `from` to second `to`. */
export const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** Slow start and slow end. */
export const smooth = (p: number) => p * p * (3 - 2 * p);
/** Fast start, slow end. */
export const easeOut = (p: number) => 1 - (1 - p) ** 3;
/** Comes down and settles with a very small bounce. */
export const land = (p: number) => 1 + 1.9 * (p - 1) ** 3 + 0.9 * (p - 1) ** 2;
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/**
 * Calls `draw` with the seconds since the start, on every frame, until `end`. A tap or a key jumps to the end.
 * The promise never fails and always resolves: a timer ends it when the tab is hidden and frames stop.
 */
export function runTimeline(end: number, draw: (t: number) => void): { done: Promise<void>; stop: () => void } {
  let stop = () => {};
  const done = new Promise<void>((resolve) => {
    let start = 0;
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      window.removeEventListener("pointerdown", finish, true);
      window.removeEventListener("keydown", finish, true);
      draw(end);
      resolve();
    };
    const timer = setTimeout(finish, end * 1000 + 900);
    window.addEventListener("pointerdown", finish, true);
    window.addEventListener("keydown", finish, true);
    requestAnimationFrame(function step(now) {
      if (over) return;
      start ||= now;
      const t = (now - start) / 1000;
      if (t >= end) finish();
      else {
        draw(t);
        requestAnimationFrame(step);
      }
    });
    stop = finish;
  });
  return { done, stop: () => stop() };
}
