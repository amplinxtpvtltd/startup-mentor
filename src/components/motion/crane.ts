import { finishButton } from "./buttonTick";
import { easeOut, land, mix, part, prefersStill, runTimeline, smooth } from "./motionSettings";

/**
 * The crane of the login: it lifts the login card off the page, and lowers the dashboard cards in.
 * Plain SVG lines, no library. A tap or a key skips it. Nothing plays when motion is reduced.
 *
 * `liftLoginCard` is called after the server accepted the login; `lowerCards` runs when the dashboard appears.
 */
const BLUE = "#0d468d";
const MAX_WAIT = 30_000; // ms: a dashboard that opens later than this simply opens
let liftedAt = 0; // when the card was lifted; the next dashboard reads it once
let openRig: HTMLElement | null = null;

/** The crane arm across the screen plus the lines (cables, hook) drawn on every frame. */
function makeRig(top: number, left = 0) {
  openRig?.remove();
  const box = document.createElement("div");
  box.className = "m-rig"; // look: motion.css
  box.setAttribute("aria-hidden", "true");
  const jib = document.createElement("div");
  jib.className = "m-jib";
  jib.style.top = `${top}px`;
  jib.style.left = `${left}px`;
  jib.style.transform = "translateX(110%)";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  box.append(jib, svg);
  document.body.append(box);
  openRig = box;
  /** Adds one line and returns the function that moves it. */
  const line = (color: string, width: number) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("stroke", color);
    path.setAttribute("stroke-width", String(width));
    svg.append(path);
    return (d: string) => path.setAttribute("d", d);
  };
  return { box, jib, line };
}

/** Takes the crane away. Called when the login page leaves. */
export function removeCrane(): void {
  openRig?.remove();
  openRig = null;
}

/** Tick on the button, then the crane lifts the card away. Never fails, so login always continues. */
export async function liftLoginCard(): Promise<void> {
  await finishButton();
  const card = document.querySelector<HTMLElement>(".m-card");
  if (!card || prefersStill()) return;
  try {
    const rect = card.getBoundingClientRect();
    const centre = rect.left + rect.width / 2;
    const wide = window.innerWidth;
    const { box, jib, line } = makeRig(10);
    const cable = line(BLUE, 2.5);
    const sling = line(BLUE, 2);
    const trolley = line(BLUE, 9);
    const hook = line("#f5b84a", 10);
    const others = document.querySelectorAll<HTMLElement>(".m-brand, main ~ footer");
    const gap = Math.min(54, Math.max(26, rect.top * 0.3)); // height of the sling between hook and card
    await runTimeline(1.45, (t) => {
      const x = mix(wide + 60, centre, smooth(part(t, 0, 0.4)));
      const down = smooth(part(t, 0.25, 0.6));
      const up = part(t, 0.7, 1.4) ** 2.2;
      const lift = -up * (rect.bottom + 90);
      const swing = up ? Math.sin((t - 0.7) * 9) * 0.9 * (1 - up) : 0;
      jib.style.transform = `translateX(${(1 - easeOut(part(t, 0, 0.3))) * 110}%)`;
      others.forEach((item) => (item.style.opacity = String(1 - part(t, 0.1, 0.4))));
      card.style.transform = `translateY(${lift}px) rotate(${swing}deg)`;
      const hookY = mix(34, rect.top - gap, down) + lift;
      trolley(`M${x - 12} 34H${x + 12}`);
      cable(hookY > 34 ? `M${x} 34V${hookY}` : "");
      hook(hookY > 20 ? `M${x} ${hookY}v4` : "");
      sling(down === 1 ? `M${centre - rect.width * 0.38} ${rect.top + lift}L${centre} ${hookY + 6}L${centre + rect.width * 0.38} ${rect.top + lift}` : "");
    }).done;
    liftedAt = performance.now();
    // Slow networks: the page is empty until the dashboard arrives, so say what is happening.
    setTimeout(() => {
      if (!box.isConnected) return;
      const note = document.createElement("p");
      note.className = "m-rig-note";
      note.textContent = "Opening your dashboard…";
      box.removeAttribute("aria-hidden");
      box.setAttribute("role", "status");
      box.append(note);
    }, 500);
  } catch {
    removeCrane(); // the drawing failed: open the dashboard without it
  }
}

/** True on the first dashboard after a login. */
const arriving = () => liftedAt > 0 && performance.now() - liftedAt < MAX_WAIT;

/**
 * Lowers the cards of `main`, the lowest row first, in at most three loads. Returns a clean-up, or nothing when
 * the person did not just log in.
 */
export function lowerCards(main: HTMLElement): (() => void) | undefined {
  if (!arriving() || prefersStill()) return;
  setTimeout(() => (liftedAt = 0), 0); // a moment later: React runs effects twice in development
  const all = [...main.querySelectorAll<HTMLElement>(".bg-surface-card.rounded-xl")].filter((card) => card.offsetWidth > 120 && !card.closest("dialog"));
  const cards = all
    .filter((card) => !all.some((other) => other !== card && other.contains(card)))
    .map((card) => ({ card, rect: card.getBoundingClientRect() }))
    .filter(({ rect }) => rect.top < window.innerHeight)
    .sort((a, b) => a.rect.top - b.rect.top);
  if (!cards.length) return;

  // Cards that stand next to each other form a row; rows are grouped into loads. The lowest load comes first,
  // so a load never passes over cards that already stand.
  const rows: Array<{ list: typeof cards; end: number }> = [];
  for (const item of cards) {
    const row = rows.at(-1);
    if (row && item.rect.top < row.end - 4) {
      row.list.push(item);
      row.end = Math.max(row.end, item.rect.bottom);
    } else rows.push({ list: [item], end: item.rect.bottom });
  }
  const top = (document.querySelector("header")?.getBoundingClientRect().bottom ?? 0) + 2;
  const { box, jib, line } = makeRig(top, main.getBoundingClientRect().left); // over the content, not over the menu
  const count = Math.min(3, rows.length);
  const loads = Array.from({ length: count }, (_, i) => rows.slice(Math.floor((i * rows.length) / count), Math.floor(((i + 1) * rows.length) / count)))
    .reverse()
    .map((load, i) => ({
      items: load.flatMap((row) => row.list),
      hung: load[0]?.list ?? [],
      bottom: Math.min(window.innerHeight, load.at(-1)?.end ?? 0),
      at: 0.05 + i * 0.5,
      cable: line(BLUE, 2),
      trolley: line(BLUE, 8),
    }));
  const last = (loads.at(-1)?.at ?? 0) + 0.62;
  // The usual "rise in" would fight with the crane; it stays off for these cards on this visit.
  cards.forEach(({ card }) => (card.style.animation = "none"));
  const greeting = main.querySelector("h1")?.closest(".isolate"); // the greeting row of each dashboard
  greeting?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, delay: last * 1000, fill: "backwards" });

  const { done, stop } = runTimeline(last + 0.45, (t) => {
    jib.style.transform = `translateX(${smooth(part(t, last + 0.1, last + 0.45)) * 110}%)`;
    for (const { items, hung, bottom, at, cable, trolley } of loads) {
      const p = part(t, at, at + 0.62);
      const drop = -(1 - land(p)) * (bottom - top + 30);
      const free = part(t, at + 0.56, at + 0.7); // after landing the cables roll up
      items.forEach(({ card }) => (card.style.transform = p < 1 ? `translateY(${drop}px)` : ""));
      let ropes = "";
      let wheels = "";
      for (const { rect } of hung) {
        const end = mix(rect.top + drop, top + 24, smooth(free));
        for (const x of [rect.left + rect.width * 0.14, rect.right - rect.width * 0.14]) {
          if (end > top + 24) ropes += `M${x} ${top + 24}V${end}`;
          if (p > 0 && free < 1) wheels += `M${x - 7} ${top + 24}h14`;
        }
      }
      cable(ropes);
      trolley(wheels);
    }
  });
  void done.then(() => box.remove());
  return stop; // the end state is the normal page
}
