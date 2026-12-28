"use client";

import { useEffect, useRef } from "react";

/**
 * A short burst of confetti that falls inside the "Onboarded" card (Startup PRD,
 * onboarding step 5). It plays only when `play` is true and never when the device
 * asks for reduced motion.
 *
 * `play` comes from the server (`OnboardingProgress.celebrate`): true only on the
 * first visit after AmpliNxt verified the documents, so it plays once.
 *
 * It must sit inside a box that is `relative overflow-hidden`; the pieces are
 * drawn with the browser's animation API and removed when they finish.
 */
const COLORS = ["#1F7BB6", "#3DC2AB", "#16A34A", "#D97706", "#0d468d"];

export function Confetti({ play }: { play: boolean }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = box.current;
    if (!container) return;
    // Skip when the server did not ask for it, or the person prefers less motion.
    if (!play) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    for (let i = 0; i < 40; i += 1) {
      const piece = document.createElement("span");
      piece.setAttribute("aria-hidden", "true");
      piece.style.cssText = `position:absolute;top:-10px;left:${Math.random() * 100}%;width:7px;height:11px;border-radius:2px;background:${COLORS[i % COLORS.length]};pointer-events:none;`;
      container.appendChild(piece);
      // Fall and spin, then remove the piece.
      const animation = piece.animate(
        [
          { transform: "translateY(0) rotate(0deg)", opacity: 1 },
          { transform: `translateY(${180 + Math.random() * 120}px) rotate(${360 + Math.random() * 360}deg)`, opacity: 0 },
        ],
        { duration: 1400 + Math.random() * 900, delay: Math.random() * 300, easing: "cubic-bezier(.2,.6,.4,1)" },
      );
      animation.onfinish = () => piece.remove();
    }
    // Remove any leftover pieces if the screen closes early.
    return () => container.replaceChildren();
  }, [play]);

  return <div ref={box} aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden" />;
}
