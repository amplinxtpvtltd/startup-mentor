import { prefersStill } from "./motionSettings";

/**
 * The tick that draws itself on a main (blue) button after the server accepted the work.
 *
 *   await finishButton();   the page leaves after this (login, code, signup): tick first, then the next page
 *   tickLastButton();       the page stays (Save): called by the success message, so every form gets it for free
 *
 * It is a layer on top of the button. The button itself, its text and its size are not touched.
 * Both do nothing when motion is reduced or the button is already gone.
 */
let lastMain: HTMLButtonElement | null = null;

// Remembers which main button was pressed last. Pressing any other button forgets it, so "Discard" never gets a tick.
if (typeof document !== "undefined") {
  document.addEventListener(
    "click",
    (event) => {
      const button = (event.target as Element | null)?.closest?.("button");
      if (button) lastMain = button.classList.contains("bg-primary-container") && button.offsetWidth > 70 ? button : null;
    },
    true,
  );
}

const SVG = "http://www.w3.org/2000/svg";

async function drawTick(stay: boolean): Promise<void> {
  const button = lastMain;
  lastMain = null;
  if (!button?.isConnected || !button.offsetWidth || prefersStill()) return;
  const layer = document.createElement("span");
  layer.className = "m-tick"; // look: motion.css
  layer.setAttribute("aria-hidden", "true"); // the message or the next page says it in words
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", "M5 12.5l4.6 4.6L19 7.5");
  path.setAttribute("pathLength", "1");
  svg.append(path);
  layer.append(svg);
  button.append(layer);
  try {
    layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    await path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 300, delay: 100, easing: "ease-out", fill: "both" }).finished;
    await layer.animate([{ opacity: 1 }, { opacity: 1 }], stay ? 150 : 700).finished;
    if (stay) {
      setTimeout(() => layer.remove(), 6000); // normally the page is gone by then
      return;
    }
    await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" }).finished;
  } catch {
    /* the button left the page while it was drawn: nothing to finish */
  }
  layer.remove();
}

/** For work after which the page leaves. About half a second, and never more than one second. */
export function finishButton(): Promise<void> {
  return Promise.race([drawTick(true), new Promise<void>((resolve) => setTimeout(resolve, 1000))]);
}

/** For work after which the page stays. */
export function tickLastButton(): void {
  void drawTick(false);
}
