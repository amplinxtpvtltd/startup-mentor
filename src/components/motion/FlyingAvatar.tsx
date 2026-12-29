"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * The initials tile that flies from a card in a list to the big tile on the profile page, and back.
 * Use the same `id` on both pages. It plays only when a link was clicked just before; otherwise it is a plain <span>.
 *
 * How it works: a click on a link remembers where the tile of that card is. When the next page shows a tile with the
 * same id, a copy flies from the old place to the new one, and the real tile appears when it lands.
 */
const MAX_WAIT = 6000; // ms: a slower page load does not play it
let left: { id: string; rect: DOMRect; at: number } | null = null;

function rememberTile(event: MouseEvent) {
  const link = (event.target as Element | null)?.closest?.("a[href]");
  if (!link) return;
  // The tile of the clicked card, or the only tile of a profile page (the "back" link is outside its card).
  const inCard = link.closest("article, li")?.querySelector<HTMLElement>("[data-tile]");
  const all = document.querySelectorAll<HTMLElement>("[data-tile]");
  const tile = inCard ?? (all.length === 1 ? all[0] : undefined);
  const id = tile?.dataset.tile;
  left = tile && id ? { id, rect: tile.getBoundingClientRect(), at: performance.now() } : null;
}

export function FlyingAvatar({ id, className, hidden, children }: { id: string; className: string; hidden?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    // Adding the same listener again changes nothing, so many tiles share one.
    document.addEventListener("click", rememberTile, true);

    const tile = ref.current;
    const from = left;
    if (!tile || !from || from.id !== id || performance.now() - from.at > MAX_WAIT) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    tile.style.visibility = "hidden";
    let copy: HTMLElement | null = null;
    const show = () => {
      copy?.remove();
      tile.style.visibility = "";
    };
    // One frame later the new page has its scroll position, so the target place is right.
    const frame = requestAnimationFrame(() => {
      left = null;
      const to = tile.getBoundingClientRect();
      if (to.bottom < 0 || to.top > window.innerHeight) return show(); // the tile is off screen: nothing to fly to
      copy = tile.cloneNode(true) as HTMLElement;
      copy.removeAttribute("data-tile");
      copy.setAttribute("aria-hidden", "true");
      Object.assign(copy.style, { visibility: "", position: "fixed", left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, margin: "0", zIndex: "35", transformOrigin: "0 0", pointerEvents: "none" });
      document.body.append(copy);
      const flight = copy.animate(
        [{ transform: `translate(${from.rect.left - to.left}px, ${from.rect.top - to.top}px) scale(${from.rect.width / to.width}, ${from.rect.height / to.height})` }, { transform: "none" }],
        { duration: 480, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
      flight.onfinish = show;
      flight.oncancel = show;
    });
    return () => {
      cancelAnimationFrame(frame);
      show();
    };
  }, [id]);

  return (
    <span ref={ref} data-tile={id} aria-hidden={hidden || undefined} className={className}>
      {children}
    </span>
  );
}
