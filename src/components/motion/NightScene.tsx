"use client";

import { useEffect, useRef } from "react";
import { land, part, prefersStill, runTimeline } from "./motionSettings";
import { createNight, nightTimes, type NightKind } from "./nightDrawing";

/**
 * The big moment over the whole screen, about four seconds: "Application submitted" or "You're selected".
 * A tap or any key skips it. It is decoration: the page below already says the same in words, so it is hidden
 * from screen readers. `onDone` runs once, when it is over; the parent then takes it away.
 */
export function NightScene({ kind, floors, title, sub, onDone }: { kind: NightKind; floors: number; title: string; sub: string; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const heading = useRef<HTMLParagraphElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  // The newest onDone, without starting the scene again when the parent renders.
  const finished = useRef(onDone);
  useEffect(() => {
    finished.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const element = canvas.current;
    const night = element && !prefersStill() ? createNight(element, kind, floors) : null;
    if (!night) {
      finished.current(); // no drawing possible: show the page
      return;
    }
    let gone = false;
    const { party, end } = nightTimes(kind);
    night.resize();
    window.addEventListener("resize", night.resize);
    const run = runTimeline(end, (t) => {
      night.draw(t);
      const rise = part(t, party, party + 0.45);
      if (heading.current) Object.assign(heading.current.style, { opacity: String(rise), transform: `translateY(${(1 - land(rise)) * 40}px)` });
      if (line.current) line.current.style.opacity = String(part(t, party + 0.35, party + 0.7));
    });
    void run.done.then(() => {
      if (gone) return;
      const close = () => !gone && finished.current();
      const fade = box.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: "forwards" });
      if (fade) fade.onfinish = close;
      setTimeout(close, 600); // hidden tab: animations stand still there
    });
    return () => {
      gone = true;
      window.removeEventListener("resize", night.resize);
      run.stop();
    };
  }, [kind, floors]);

  return (
    <div ref={box} aria-hidden="true" data-print="hide" className="m-night">
      <canvas ref={canvas} />
      <div className="m-night-words">
        <p ref={heading} className="m-night-title" style={{ opacity: 0 }}>{title}</p>
        <p ref={line} className="m-night-sub" style={{ opacity: 0 }}>{sub}</p>
      </div>
      <p className="m-night-skip">Tap to skip</p>
    </div>
  );
}
