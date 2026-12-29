"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { readStored, writeStored } from "@/lib/storage";
import { prefersStill } from "./motionSettings";

/**
 * Watches what the server opened since the last visit in this browser:
 *  - the startup became "Selected"  -> the "You're selected" scene, once
 *  - menu rows that were locked are open now -> their lock breaks open
 *
 * Only the last seen state is kept in the browser. It decides nothing: access always comes from the server.
 */
const KEY = "access.seen";
// Loaded only when it plays: this file is part of every portal page, and the scene is needed once.
const NightScene = dynamic(() => import("./NightScene").then((file) => file.NightScene), { ssr: false });

interface Seen {
  who: number;
  access: string;
  locked: string[];
}

/** A short number instead of the e-mail address, so no personal data is stored. Tells two people on one computer apart. */
function mark(text: string): number {
  let sum = 0;
  for (const letter of text) sum = (Math.imul(sum, 31) + letter.charCodeAt(0)) | 0;
  return sum;
}

export function AccessMoment({ email, access, items, startupName }: { email: string; access: string; items: Array<{ href: string; locked?: boolean }>; startupName?: string }) {
  const [scene, setScene] = useState(false);
  const [opened, setOpened] = useState<string[]>([]); // addresses of the rows that just unlocked
  const locked = items.filter((item) => item.locked).map((item) => item.href).join(" ");
  const open = items.filter((item) => !item.locked).map((item) => item.href).join(" ");

  useEffect(() => {
    const who = mark(email);
    const seen = readStored<Seen | null>(KEY, null);
    // A moment later, because React runs effects twice in development and both runs must see the old state.
    const timer = setTimeout(() => writeStored(KEY, { who, access, locked: locked ? locked.split(" ") : [] } satisfies Seen), 0);
    if (seen?.who === who && seen.access !== access && Array.isArray(seen.locked) && !prefersStill()) {
      const nowOpen = open.split(" ");
      setOpened(seen.locked.filter((href) => nowOpen.includes(href))); // eslint-disable-line react-hooks/set-state-in-effect -- the last state exists only in the browser
      setScene(access === "SELECTED");
    }
    return () => clearTimeout(timer);
  }, [email, access, locked, open]);

  // The locks break after the scene, one after another.
  useEffect(() => {
    if (scene || !opened.length) return;
    const timers = opened.map((href, i) => setTimeout(() => breakLock(href), 500 + i * 260));
    return () => timers.forEach(clearTimeout);
  }, [scene, opened]);

  if (!scene) return null;
  return <NightScene kind="selected" floors={7} title="You’re selected" sub={startupName ? `Welcome to the program, ${startupName}.` : "Welcome to the program."} onDone={() => setScene(false)} />;
}

/** Draws a lock on the menu row; it shakes, splits into two halves that fall, and light runs over the row. */
function breakLock(href: string): void {
  const row = document.querySelector<HTMLElement>(`#portal-menu a[href="${CSS.escape(href)}"]`);
  const place = row?.getBoundingClientRect();
  if (!row || !place?.width || place.left < 0) return; // phones: the menu is closed
  row.classList.add("m-unlock");
  setTimeout(() => row.classList.remove("m-unlock"), 2000);
  for (const side of [-1, 1]) {
    const half = document.createElement("span");
    half.className = "material-symbols-outlined m-lock-half";
    half.textContent = "lock";
    half.setAttribute("aria-hidden", "true");
    Object.assign(half.style, { left: `${place.right - 30}px`, top: `${place.top + place.height / 2 - 8}px`, clipPath: side < 0 ? "inset(0 50% 0 0)" : "inset(0 0 0 50%)" });
    document.body.append(half);
    const fall = half.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: "rotate(-9deg)", opacity: 1, offset: 0.1 },
        { transform: "rotate(9deg)", opacity: 1, offset: 0.2 },
        { transform: "rotate(-7deg)", opacity: 1, offset: 0.3 },
        { transform: "none", opacity: 1, offset: 0.4 },
        { transform: `translate(${side * 9}px, -6px) rotate(${side * 30}deg)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${side * 16}px, 44px) rotate(${side * 120}deg)`, opacity: 0 },
      ],
      { duration: 1200, fill: "forwards" },
    );
    fall.onfinish = () => half.remove();
    fall.oncancel = () => half.remove();
  }
}
