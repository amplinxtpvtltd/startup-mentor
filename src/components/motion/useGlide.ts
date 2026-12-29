"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * Slides the "selected" marker of a tab bar, switch or menu from the old item to the new one.
 *
 * The selected item needs the class `glide-on` (its colour is `--glide-bg`, see motion.css). After `value` changes, the
 * marker (the item's ::before) starts at the place of the old item and moves home.
 * `group` names the control. Places are kept per group outside React, because the login form is rebuilt when the role
 * changes and would forget them.
 */
interface Place {
  value: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
const places = new Map<string, Place>();

export function useGlide(container: RefObject<HTMLElement | null>, group: string, value: string) {
  useLayoutEffect(() => {
    const box = container.current;
    const item = box?.querySelector<HTMLElement>(".glide-on");
    if (!box || !item) {
      places.delete(group); // nothing selected (for example a page that is not in the menu)
      return;
    }
    // Measured inside the control, so scrolling the page or the tab bar does not matter.
    const outer = box.getBoundingClientRect();
    const inner = item.getBoundingClientRect();
    const now: Place = { value, x: inner.left - outer.left + box.scrollLeft, y: inner.top - outer.top + box.scrollTop, width: inner.width, height: inner.height };
    const old = places.get(group);
    places.set(group, now);
    if (!old || old.value === value || !now.width || !old.width) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    item.animate(
      [{ transform: `translate(${old.x - now.x}px, ${old.y - now.y}px) scale(${old.width / now.width}, ${old.height / now.height})` }, { transform: "none" }],
      { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::before" },
    );
  }, [container, group, value]);
}
