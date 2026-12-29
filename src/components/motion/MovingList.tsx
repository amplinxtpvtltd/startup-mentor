"use client";

import { useLayoutEffect, useRef, type HTMLAttributes, type Ref } from "react";
import { prefersStill } from "./motionSettings";

/**
 * A list, grid or table body whose rows glide to their new place when it is filtered, sorted or shortened.
 * Use it in place of the <ul>, <div> or <tbody>. Its children are the rows and need a stable React `key`.
 * New cards already rise in by motion.css; new table rows fade in here.
 */
const MAX_ROWS = 80; // enough for what fits on a screen

export function MovingList({ as = "ul", ...rest }: { as?: "ul" | "div" | "tbody" } & HTMLAttributes<HTMLElement>) {
  const list = useRef<HTMLElement>(null);
  const before = useRef<{ width: number; places: Map<Element, { x: number; y: number }> } | null>(null);

  // No dependency list on purpose: the places must be read after every render, also when only the filter changed.
  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    const rows = ([...box.children] as HTMLElement[]).slice(0, MAX_ROWS);
    const places = new Map(rows.map((row) => [row as Element, { x: row.offsetLeft, y: row.offsetTop }]));
    const old = before.current;
    before.current = { width: box.offsetWidth, places };
    // After a window resize every place is different, but nothing was filtered.
    if (!old || old.width !== box.offsetWidth || prefersStill()) return;
    for (const row of rows) {
      const from = old.places.get(row);
      const to = places.get(row);
      if (!to) continue;
      if (!from) {
        if (row.tagName === "TR") row.animate([{ opacity: 0 }, { opacity: 1 }], 260);
      } else if (from.x !== to.x || from.y !== to.y) {
        row.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }], { duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      }
    }
  });

  const Tag = as as "ul"; // the three tags take the same attributes here
  return <Tag ref={list as Ref<HTMLUListElement>} {...rest} />;
}
