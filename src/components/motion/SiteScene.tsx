"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { readStored, writeStored } from "@/lib/storage";
import { drawSite, type SiteHandle } from "./siteDrawing";

/**
 * The building-site drawing (cranes building towers) in its different places. It is decoration only:
 * hidden from screen readers, it never takes clicks, and people who ask for less motion see a finished, still picture.
 *
 *   <AuthScene />    behind login, signup and system pages. Runs all the time, so it has a pause button.
 *   <WizardScene />  behind a wizard: one floor per finished step.
 *   <SmallScene />   next to a dashboard greeting ("strip") or at the end of a portal page ("foot"). Builds once, then rests.
 */

/** Remembers in this browser that the person paused the login background. */
const PAUSE_KEY = "background.paused";

/** `longPage`: the form fills a phone screen (signup), so phones get no drawing behind its text. */
export function AuthScene({ longPage = false }: { longPage?: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const handle = useRef<SiteHandle | null>(null);
  // null until the browser has read the saved choice, so the server and the first browser render are the same.
  const [paused, setPaused] = useState<boolean | null>(null);

  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    // Phones show only the left tower; larger screens show the full width around the card.
    const phone = window.matchMedia("(max-width: 639px)");
    const fit = () => {
      element.setAttribute("viewBox", phone.matches ? "170 60 340 520" : "0 0 1600 560");
      element.setAttribute("preserveAspectRatio", phone.matches ? "xMidYMax meet" : "xMidYMax slice");
    };
    fit();
    phone.addEventListener("change", fit);
    const drawing = drawSite(element, "auth");
    handle.current = drawing;
    const saved = readStored<unknown>(PAUSE_KEY, false) === true;
    drawing.setPaused(saved);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still) setPaused(saved); // eslint-disable-line react-hooks/set-state-in-effect -- the saved choice exists only in the browser
    return () => {
      phone.removeEventListener("change", fit);
      drawing.destroy();
    };
  }, []);

  function toggle() {
    const next = !paused;
    setPaused(next);
    handle.current?.setPaused(next);
    writeStored(PAUSE_KEY, next);
  }

  return (
    <>
      <div aria-hidden="true" className={`site-scene site-auth ${paused ? "site-paused" : ""} ${longPage ? "max-sm:hidden!" : ""}`}>
        <svg ref={svg} />
      </div>
      {/* No button when motion is reduced: nothing moves then. */}
      {paused !== null && (
        <button type="button" onClick={toggle} aria-label={paused ? "Play background animation" : "Pause background animation"} className={`site-pause ${longPage ? "max-sm:hidden!" : ""}`}>
          <Icon name={paused ? "play_arrow" : "pause"} />
        </button>
      )}
    </>
  );
}

/** The last step shown in this visit, per wizard. It tells which way the person moved. Only written in the browser. */
const lastStep = new Map<string, number>();

/**
 * `step` is the open step (1 to `total`); use `total + 1` for "all done" (the roof goes on).
 * `name` keeps the Startup and the Mentor wizard apart.
 *
 * It also tells motion.css which way the step card slides, through `data-step-move` on <html>.
 */
export function WizardScene({ name, step, total }: { name: string; step: number; total: number }) {
  const svg = useRef<SVGSVGElement>(null);

  // Before the first paint, so the card starts from the right side.
  useLayoutEffect(() => {
    const element = svg.current;
    if (!element) return;
    const before = lastStep.get(name);
    const root = document.documentElement;
    if (before !== undefined && before !== step) root.dataset.stepMove = step > before ? "forward" : "back";

    const done = step > total;
    const built = step - 1;
    // Next was pressed: the floor of the finished step is delivered now. "All done" always shows the last floor and the roof.
    const from = done ? total - 1 : before !== undefined && before < step ? before - 1 : built;
    element.setAttribute("viewBox", "0 0 1600 560");
    element.setAttribute("preserveAspectRatio", "xMinYMax slice");
    const drawing = drawSite(element, "wizard", { total, built, from, roof: done });

    // Saved a moment later: React runs effects twice in development, and the second run must see the same "before".
    const timer = setTimeout(() => lastStep.set(name, step), 0);
    return () => {
      clearTimeout(timer);
      drawing.destroy();
      delete root.dataset.stepMove;
    };
  }, [name, step, total]);

  return (
    <div aria-hidden="true" className="site-scene site-wizard">
      <svg ref={svg} />
    </div>
  );
}

/** Phones: a tiny building at the end of the wizard's progress line, one floor per finished step. Sits in a `relative` box. */
export function MiniTower({ step, total }: { step: number; total: number }) {
  return (
    <svg aria-hidden="true" className="mini-tower" width="18" height={total * 4 + 1} viewBox={`0 0 18 ${total * 4 + 1}`}>
      <path d={`M1.5 ${total * 4 + 1}V1h15v${total * 4}`} fill="none" stroke="#c3c6d2" strokeDasharray="2 2" />
      {Array.from({ length: Math.min(step - 1, total) }, (_, floor) => (
        <rect key={floor} x="2" y={(total - floor - 1) * 4 + 1.5} width="14" height="3" rx="0.5" fill={floor % 2 ? "#3dc2ab" : "#1f7bb6"} />
      ))}
    </svg>
  );
}

/** `place="strip"` needs a parent with `relative isolate`. `drop` is the gap in pixels to the card it stands on. */
export function SmallScene({ place, drop }: { place: "strip" | "foot"; drop?: number }) {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    let drawing: SiteHandle | null = null;
    // Start when it can be seen: at the end of a long page that is only after scrolling.
    const watcher = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watcher.disconnect();
      drawing = drawSite(element, "small");
    });
    watcher.observe(element);
    return () => {
      watcher.disconnect();
      drawing?.destroy();
    };
  }, []);

  return (
    <div aria-hidden="true" data-print="hide" className={`site-scene site-${place}`} style={drop === undefined ? undefined : ({ "--drop": `${drop}px` } as React.CSSProperties)}>
      <svg ref={svg} viewBox="0 18 1600 482" preserveAspectRatio="xMidYMax meet" />
    </div>
  );
}
