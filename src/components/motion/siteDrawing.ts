/**
 * Draws the building site used behind and inside the portal pages: a skyline, one or two towers and the cranes that
 * deliver their floors. Plain SVG and `requestAnimationFrame`, no library. `SiteScene` puts it in the page;
 * the colours and one-time line drawing are in motion.css.
 */

/** Which drawing: behind login (never stops), behind the wizards (one floor per step), or a small one inside a page. */
export type SiteKind = "auth" | "wizard" | "small";

/** Floors of the wizard tower, from the ground up: `built` stand, `from` of them stood before (the rest are delivered now). */
export interface WizardFloors {
  total: number;
  built: number;
  from: number;
  /** Everything is done: put the roof on. */
  roof: boolean;
}

export interface SiteHandle {
  /** Stops all work and empties the drawing. */
  destroy: () => void;
  setPaused: (paused: boolean) => void;
}

/** One thing the crane can carry: a floor or the roof. `y` is the top edge where it belongs. */
interface Part {
  g: SVGElement;
  y: number;
}

const GROUND = 500; // y of the ground line, in drawing units

const smooth = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y + h}V${y}h${w}v${h}z`;

export function drawSite(svg: SVGSVGElement, kind: SiteKind, floors?: WizardFloors): SiteHandle {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let paused = false;
  let destroyed = false;

  /** Creates one SVG element inside a parent. */
  function add(parent: Element, tag: string, attrs: Record<string, string | number>): SVGElement {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
    parent.append(el);
    return el;
  }
  const line = (d: string, delay: number, soft = false) => add(svg, "path", { d, pathLength: 1, class: `site-line${soft ? " site-soft" : ""}`, style: `--d:${delay}s` });

  /**
   * Runs draw(0..1) over `ms`. Time stands still while paused, and the browser stops it in a hidden tab.
   * After `destroy` the promise never settles, so the work that waits for it simply ends.
   */
  function tween(ms: number, draw: (p: number) => void = () => {}): Promise<void> {
    return new Promise((resolve) => {
      let done = 0;
      let before = performance.now();
      const step = (now: number) => {
        if (destroyed) return;
        if (!paused) done += Math.min(50, Math.max(0, now - before)); // the cap avoids a jump after a hidden tab
        before = now;
        const p = Math.min(1, done / ms);
        if (!paused) draw(smooth(p));
        if (p < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  /* ---- Clouds (login only) and skyline ---- */
  if (kind === "auth") {
    // [height, seconds already flown, resting place when motion is reduced]
    for (const [y, start, rest] of [[70, 0, 420], [130, -28, 1010], [35, -50, 1330]] as const) {
      const cloud = add(svg, "g", { class: "site-cloud", style: `--w:${start}s`, ...(still ? { transform: `translate(${rest} 0)` } : {}) });
      add(cloud, "path", { d: `M0 ${y + 34}h120a20 20 0 0 0 0-40a34 34 0 0 0-62-12a24 24 0 0 0-40 16a18 18 0 0 0-18 36z`, fill: "#fff", stroke: "#0d468d", "stroke-opacity": 0.13 });
    }
  }
  // [x, top, width] of each building. The outer ones fill very wide windows.
  const skyline = [[-180, 330, 90], [-70, 260, 80], [30, 350, 75], [120, 290, 65], [470, 380, 70], [560, 320, 85], [665, 400, 80], [760, 350, 75], [850, 410, 85], [950, 330, 80], [1045, 390, 70], [1420, 300, 70], [1505, 370, 85], [1610, 280, 80], [1710, 350, 90]] as const;
  skyline.forEach(([x, y, w], n) => {
    add(svg, "rect", { x, y, width: w, height: GROUND - y, fill: "#f0f4ff" });
    line(box(x, y, w, GROUND - y), n * 0.05, true);
    for (let row = 0; y + 16 + row * 26 < GROUND - 18; row += 1) {
      for (let col = 0; col < Math.floor((w - 12) / 19); col += 1) {
        // A fixed pattern (not random) decides which windows blink, so the picture is the same on every visit.
        const blink = kind === "auth" && (row * 5 + col * 3 + n) % 7 === 0;
        add(svg, "rect", { x: x + 10 + col * 19, y: y + 14 + row * 26, width: 9, height: 12, class: blink ? "site-back site-blink" : "site-back", style: `--w:${-((n * 5 + row * 3 + col) % 9)}s` });
      }
    }
  });
  line(`M-2000 ${GROUND}H3600`, 0);

  /** One tower with its crane. `side` 1 = crane on the right of the tower, -1 = on the left. */
  function site({ left, width, count, floorHeight, side }: { left: number; width: number; count: number; floorHeight: number; side: 1 | -1 }) {
    const centre = left + width / 2;
    const top = GROUND - count * floorHeight;
    const jib = top - (kind === "wizard" ? 76 : 100); // height of the crane's arm
    const mast = side > 0 ? left + width + 46 : left - 62;
    const yard = centre + side * (width / 2 + 120); // where the crane picks parts up

    // Crane: mast, cross-bracing, arm and tie bars.
    line(`M${mast} ${GROUND}V${jib - 36}M${mast + 16} ${GROUND}V${jib - 36}`, 0.5);
    let zigzag = `M${mast} ${GROUND}`;
    for (let y = GROUND - 20, s = 1; y > jib; y -= 20, s = 1 - s) zigzag += `L${mast + 16 * s} ${y}`;
    line(zigzag, 0.7, true);
    const tip = centre - side * 70;
    const tail = yard + side * 45;
    line(`M${tip} ${jib}H${tail}M${tip} ${jib}L${mast + 8} ${jib - 36}L${tail} ${jib}`, 0.8);

    // Every floor has an outline (the plan) and a solid part that the crane delivers.
    const cols = Math.floor((width - 16) / 40);
    const gap = (width - cols * 26) / (cols + 1);
    const windowHeight = floorHeight - 32;
    const parts: Part[] = [];
    for (let i = 0; i < count; i += 1) {
      const y = GROUND - floorHeight * (i + 1);
      line(box(left, y, width, floorHeight), 0.3 + i * 0.12);
      const g = add(svg, "g", { opacity: 0 });
      add(g, "rect", { x: left, y, width, height: floorHeight, fill: i % 2 ? "#e6eeff" : "#f3f7ff", stroke: "#0d468d", "stroke-opacity": 0.3 });
      add(g, "rect", { x: left - 4, y, width: width + 8, height: 6, fill: "#8fbbdc" });
      for (let col = 0; col < cols; col += 1) add(g, "rect", { x: left + gap + col * (26 + gap), y: y + 17, width: 26, height: windowHeight, rx: 1.5, class: "site-window", style: `--w:${col * 0.15}s` });
      parts.push({ g, y });
    }
    const roof = add(svg, "g", { opacity: 0 });
    add(roof, "path", { d: `M${left - 7} ${top}v-9h${width + 14}v9zM${left + 20} ${top - 9}v-17h46v17z`, fill: "#9fdccf" });
    parts.push({ g: roof, y: top - 26 });

    // Hook and cable. hang() is the only place that moves them.
    const cable = add(svg, "path", { fill: "none", stroke: "#0d468d", "stroke-opacity": 0.45, "stroke-width": kind === "small" ? 3.2 : 1.5 });
    let hookX = centre;
    let hookY = jib + 40;
    function hang(x: number, y: number) {
      hookX = x;
      hookY = y;
      cable.setAttribute("d", `M${x - 9} ${jib}h18M${x} ${jib}V${y - 14}l-34 14M${x} ${y - 14}l34 14`);
    }
    hang(hookX, hookY);

    /** Puts a part in place at once, with its lights on. */
    function place({ g }: Part) {
      g.setAttribute("opacity", "1");
      g.removeAttribute("transform");
      g.classList.add("site-lit");
    }
    /** The crane picks a part up, carries it over and lowers it. `speed` below 1 is faster. */
    async function deliver(part: Part, speed = 1) {
      if (still) return place(part);
      const x0 = hookX;
      const y0 = hookY;
      const carry = jib + 34;
      const low = GROUND - 90;
      const hold = (x: number, y: number) => {
        hang(x, y);
        part.g.setAttribute("transform", `translate(${x - centre} ${y - part.y})`);
      };
      await tween(900 * speed, (p) => hang(mix(x0, yard, p), y0)); // along the arm first, then down, so the cable never crosses the tower
      await tween(900 * speed, (p) => hang(yard, mix(y0, low, p)));
      hold(yard, low);
      await tween(400 * speed, (p) => part.g.setAttribute("opacity", String(p)));
      await tween(1300 * speed, (p) => hold(yard, mix(low, carry, p)));
      await tween(1300 * speed, (p) => hold(mix(yard, centre, p), carry));
      await tween(1300 * speed, (p) => hold(centre, mix(carry, part.y, p)));
      place(part);
      await tween(700 * speed, (p) => hang(centre, mix(part.y, jib + 40, p)));
    }
    /** Builds the whole tower. `ready` floors stand from the start. `repeat` begins again after a rest. */
    async function run({ ready, wait, repeat }: { ready: number; wait: number; repeat: boolean }) {
      parts.slice(0, still ? parts.length : ready).forEach(place);
      if (still) return;
      await tween(wait);
      let from = ready;
      for (;;) {
        for (const part of parts.slice(from)) {
          await deliver(part);
          await tween(1200);
        }
        if (!repeat) return;
        await tween(9000);
        await tween(1800, (p) => parts.forEach(({ g }) => g.setAttribute("opacity", String(1 - p))));
        parts.forEach(({ g }) => g.classList.remove("site-lit"));
        from = 0;
      }
    }
    return { parts, place, deliver, run };
  }

  if (kind === "wizard" && floors) {
    // One tower on the left, one floor per step.
    const floorHeight = 52;
    const tower = site({ left: 66, width: 150, count: floors.total, floorHeight, side: 1 });
    const before = Math.min(floors.from, floors.built);
    tower.parts.slice(0, before).forEach(tower.place);
    // Mark the floor of the step that is open now.
    if (floors.built < floors.total) add(svg, "path", { d: box(66, GROUND - floorHeight * (floors.built + 1), 150, floorHeight), class: "site-now" });
    void (async () => {
      if (!still && before < floors.built) await tween(500); // let the outlines appear first
      const waiting = tower.parts.slice(before, floors.built);
      const roof = tower.parts[floors.total];
      if (floors.roof && roof) waiting.push(roof);
      for (const part of waiting) await tower.deliver(part, 0.45);
    })();
  } else {
    const leftSite = site({ left: 215, width: 170, count: 4, floorHeight: 66, side: 1 });
    const rightSite = site({ left: 1215, width: 150, count: 5, floorHeight: 66, side: -1 });
    const auth = kind === "auth";
    void leftSite.run({ ready: auth ? 1 : 3, wait: auth ? 1800 : 1000, repeat: auth });
    void rightSite.run({ ready: auth ? 2 : 5, wait: auth ? 4500 : 1400, repeat: auth });
  }

  return {
    destroy() {
      destroyed = true;
      svg.replaceChildren();
    },
    setPaused(value) {
      paused = value;
    },
  };
}
