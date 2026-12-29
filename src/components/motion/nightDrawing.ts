import { easeOut, land, mix, part, smooth } from "./motionSettings";

/**
 * Draws the night city of the big moments on a canvas: flat shapes, no library, no pictures.
 *   "submitted"  the crane sets the last floor, then the windows light up
 *   "selected"   the finished building lights up from the ground to the roof
 * Both end with a green roof, a flag, search lights and a few fireworks.
 */
export type NightKind = "submitted" | "selected";

const COLUMNS = 5; // windows per floor
const FIREWORKS = [
  { x: 0.2, y: 0.3, color: "#ffc45e" },
  { x: 0.8, y: 0.26, color: "#3dc2ab" },
  { x: 0.12, y: 0.5, color: "#ffffff" },
  { x: 0.9, y: 0.46, color: "#6fb7ff" },
  { x: 0.7, y: 0.4, color: "#ffc45e" },
];

/** Always the same "random" number for the same input, so the picture never changes. */
const seed = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5;
  return v - Math.floor(v);
};

export function nightTimes(kind: NightKind) {
  const lights: [number, number] = kind === "selected" ? [0.4, 1.8] : [1.35, 2.2];
  const party = lights[1] - 0.05; // roof, flag, fireworks and title
  return { lights, party, end: party + 2 };
}

/** Returns null when the browser gives no canvas; the page then opens without the scene. */
export function createNight(canvas: HTMLCanvasElement, kind: NightKind, floors: number) {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const c = context;
  const { lights, party } = nightTimes(kind);
  let width = 0;
  let height = 0;
  let back = document.createElement("canvas");

  /** Sky and skyline never move, so they are drawn once and copied on every frame. */
  function resize() {
    const density = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * density;
    canvas.height = height * density;
    c.setTransform(density, 0, 0, density, 0, 0);
    back = document.createElement("canvas");
    back.width = canvas.width;
    back.height = canvas.height;
    const b = back.getContext("2d");
    if (!b) return;
    const ground = height * 0.88;
    b.scale(density, density);
    const sky = b.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, "#06142b");
    sky.addColorStop(0.55, "#0c2d60");
    sky.addColorStop(0.85, "#1f6595");
    sky.addColorStop(1, "#3f9fae");
    b.fillStyle = sky;
    b.fillRect(0, 0, width, height);
    // Stars
    b.fillStyle = "#fff";
    for (let i = 0; i < 110; i++) {
      const size = seed(i) > 0.85 ? 2 : 1.2;
      b.globalAlpha = 0.2 + seed(i) * 0.6;
      b.fillRect(seed(i + 200) * width, seed(i + 400) * ground * 0.6, size, size);
    }
    b.globalAlpha = 1;
    // Two rows of houses, the far one lighter
    const layers = [
      { start: 0, color: "#17477a", low: 0.13, high: 0.3 },
      { start: 50, color: "#0f3462", low: 0.07, high: 0.2 },
    ];
    for (const { start, color, low, high } of layers) {
      for (let x = -20, i = start; x < width + 20; i++) {
        const w = 38 + seed(i + 9) * 46;
        const tall = (low + seed(i + 3) * (high - low)) * height;
        b.fillStyle = color;
        b.fillRect(x, ground - tall, w, tall);
        b.fillStyle = "#ffc45e";
        b.globalAlpha = 0.5;
        for (let wy = ground - tall + 10; wy < ground - 10; wy += 15) {
          for (let wx = x + 8; wx < x + w - 9; wx += 12) if (seed(wx * 3 + wy + i) > 0.8) b.fillRect(wx, wy, 4, 6);
        }
        b.globalAlpha = 1;
        x += w + seed(i) * 9;
      }
    }
    b.fillStyle = "#081d3a";
    b.fillRect(0, ground, width, height - ground);
  }

  function draw(t: number) {
    const ground = height * 0.88;
    const floorHeight = Math.min(50, (height * 0.5) / floors);
    const wide = Math.min(250, width * 0.5);
    const centre = width / 2;
    const left = centre - wide / 2;
    const roofY = ground - floors * floorHeight;
    const lit = part(t, ...lights);

    c.clearRect(0, 0, width, height);
    c.drawImage(back, 0, 0, width, height);

    // Warm glow behind the tower grows with the lights.
    const glow = c.createRadialGradient(centre, ground - floorHeight * 2, 10, centre, ground - floorHeight * 2, wide * 2.1);
    glow.addColorStop(0, `rgba(255,196,94,${0.42 * lit})`);
    glow.addColorStop(1, "rgba(255,196,94,0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, width, height);

    // Two search lights from the roof when everything is on.
    const beam = part(t, party, party + 0.4);
    if (beam) {
      for (const side of [-1, 1]) {
        c.save();
        c.translate(centre + side * wide * 0.3, roofY - 10);
        c.rotate(side * (0.42 + Math.sin(t * 1.6 + side) * 0.2));
        const ray = c.createLinearGradient(0, 0, 0, -height);
        ray.addColorStop(0, `rgba(190,235,255,${0.3 * beam})`);
        ray.addColorStop(1, "rgba(190,235,255,0)");
        c.fillStyle = ray;
        c.beginPath();
        c.moveTo(-5, 0);
        c.lineTo(-height * 0.09, -height);
        c.lineTo(height * 0.09, -height);
        c.lineTo(5, 0);
        c.fill();
        c.restore();
      }
    }

    /** One floor with its windows. `index` 0 is the ground floor; the lights go on from there. */
    const floor = (index: number, y: number, x = left) => {
      c.fillStyle = index % 2 ? "#c3d5f1" : "#d6e3f8";
      c.fillRect(x, y, wide, floorHeight);
      c.fillStyle = "#0d468d";
      c.fillRect(x, y, 5, floorHeight);
      c.fillRect(x + wide - 5, y, 5, floorHeight);
      c.fillStyle = "#6fa8d3";
      c.fillRect(x - 6, y - 3, wide + 12, 6);
      const ww = wide * 0.11;
      const wh = floorHeight * 0.46;
      for (let k = 0; k < COLUMNS; k++) {
        const turn = index * COLUMNS + k;
        const on = smooth(part(lit * (floors * COLUMNS + 4), turn, turn + 4));
        const wx = x + (wide / COLUMNS) * (k + 0.5) - ww / 2;
        const wy = y + floorHeight * 0.32;
        c.fillStyle = "#28568f";
        c.fillRect(wx, wy, ww, wh);
        if (!on) continue;
        c.fillStyle = "#ffc45e";
        c.globalAlpha = on;
        c.fillRect(wx, wy, ww, wh);
        c.globalAlpha = on * 0.22;
        c.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        c.globalAlpha = 1;
      }
    };
    const placed = kind === "selected" ? 1 : part(t, 0.2, 1.25); // 1 = the last floor stands
    const standing = placed < 1 ? floors - 1 : floors;
    for (let i = 0; i < standing; i++) floor(i, ground - (i + 1) * floorHeight);
    // Entrance
    c.fillStyle = "#0a2447";
    c.fillRect(centre - 17, ground - floorHeight * 0.68, 34, floorHeight * 0.68);
    c.fillStyle = "#3dc2ab";
    c.fillRect(centre - 28, ground - floorHeight * 0.76, 56, 6);

    if (kind === "submitted") drawCrane();

    /** The crane with the last floor; it fades away after its work. */
    function drawCrane() {
      const mast = centre + wide / 2 + Math.min(54, width * 0.09);
      const jib = roofY - Math.max(64, height * 0.1);
      const tip = centre - wide * 0.72;
      c.globalAlpha = 1 - smooth(part(t, 1.45, 2.1));
      c.strokeStyle = "#8fc4ea";
      c.lineWidth = 2;
      c.beginPath();
      for (let y = ground; y > jib; y -= 18) {
        const next = Math.max(jib, y - 18);
        c.moveTo(mast - 8, y);
        c.lineTo(mast + 8, next);
        c.moveTo(mast + 8, y);
        c.lineTo(mast - 8, next);
      }
      for (const x of [mast - 8, mast + 8]) {
        c.moveTo(x, ground);
        c.lineTo(x, jib - 30);
      }
      for (const y of [jib, jib - 11]) {
        c.moveTo(tip, y);
        c.lineTo(mast + 80, y);
      }
      for (let x = tip; x < mast + 70; x += 22) {
        c.moveTo(x, jib);
        c.lineTo(x + 11, jib - 11);
        c.lineTo(x + 22, jib);
      }
      c.moveTo(centre - wide * 0.4, jib - 11);
      c.lineTo(mast, jib - 46);
      c.lineTo(mast + 74, jib - 11);
      c.stroke();
      c.fillStyle = "#f5b84a";
      c.fillRect(mast + 54, jib, 26, 18);
      if (placed < 1) {
        const y = mix(jib + 34, roofY, land(placed));
        const sway = Math.sin(t * 5) * 7 * (1 - placed);
        c.beginPath();
        c.moveTo(centre, jib);
        c.lineTo(centre + sway, y - 20);
        c.lineTo(left + 14 + sway, y);
        c.moveTo(centre + sway, y - 20);
        c.lineTo(left + wide - 14 + sway, y);
        c.stroke();
        floor(floors - 1, y, left + sway);
      }
      c.globalAlpha = 1;
    }

    // Green roof and a flag at the end.
    const roof = easeOut(part(t, lights[1] - 0.15, lights[1] + 0.15));
    if (roof) {
      const wave = Math.sin(t * 9) * 3;
      c.fillStyle = "#3dc2ab";
      c.fillRect(centre - (wide / 2) * roof, roofY - 9, wide * roof, 9);
      c.strokeStyle = "#fff";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(centre, roofY - 9);
      c.lineTo(centre, roofY - 9 - 38 * roof);
      c.stroke();
      c.fillStyle = "#ffc45e";
      c.beginPath();
      c.moveTo(centre, roofY - 47 * roof);
      c.quadraticCurveTo(centre + 14, roofY - 52 + wave, centre + 28, roofY - 38 + wave);
      c.lineTo(centre, roofY - 30);
      c.fill();
    }

    // Fireworks: every spark flies out, slows down and falls.
    c.lineCap = "round";
    FIREWORKS.forEach((burst, n) => {
      const age = t - party - n * 0.18;
      if (age < 0 || age > 1.5) return;
      const reach = Math.min(width, height) * 0.27 * (0.8 + seed(n) * 0.4);
      const point = (time: number, angle: number, speed: number): [number, number] => {
        const far = reach * speed * (1 - Math.exp(-3.2 * Math.max(0, time)));
        return [burst.x * width + Math.cos(angle) * far, burst.y * height + Math.sin(angle) * far + 70 * time * time];
      };
      c.strokeStyle = burst.color;
      c.lineWidth = 2.2;
      c.globalAlpha = Math.min(1, (1.5 - age) * 1.3);
      c.beginPath();
      for (let k = 0; k < 30; k++) {
        const angle = (k / 30) * Math.PI * 2;
        const speed = 0.55 + seed(k + n * 40) * 0.45;
        c.moveTo(...point(age - 0.07, angle, speed));
        c.lineTo(...point(age, angle, speed));
      }
      c.stroke();
      c.globalAlpha = 1;
    });
  }

  return { resize, draw };
}
