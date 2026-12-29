"use client";

import { useEffect, useState } from "react";

/**
 * A number that counts up from 0 when the page opens (dashboard totals).
 * The server sends the real number, so it is right without JavaScript and for screen readers with motion reduced.
 */
const DURATION = 800; // ms

export function CountUp({ value }: { value: number }) {
  const [progress, setProgress] = useState(1); // 1 = the full number

  useEffect(() => {
    if (value < 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let start = 0;
    const step = (now: number) => {
      start ||= now;
      const p = Math.min(1, (now - start) / DURATION);
      setProgress(1 - (1 - p) ** 3); // fast first, then slows down
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      <span aria-hidden="true">{progress >= 1 ? value : Math.round(value * progress)}</span>
      <span className="sr-only">{value}</span>
    </>
  );
}
