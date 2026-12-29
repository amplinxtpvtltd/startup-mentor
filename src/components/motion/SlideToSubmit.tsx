"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * "Slide to submit" on the last registration step. Dragging the knob to the end sends the application.
 * Not everyone can drag: a click, tap or Enter on the knob does the same.
 * It slides back by itself when `onSubmit` ends and the page is not busy any more (something is missing, or no connection).
 */
const KNOB = 48; // px, same as .m-slide button in motion.css

export function SlideToSubmit({ busy, onSubmit }: { busy: boolean; onSubmit: () => void | Promise<void> }) {
  const track = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; max: number; moved: boolean } | null>(null);
  const dragged = useRef(false); // a drag also ends with a click event; this tells the two apart
  const [x, setX] = useState(0); // 0 (start) to 1 (end)
  const [dragging, setDragging] = useState(false);
  const [sending, setSending] = useState(false);
  const locked = sending || busy;

  async function send() {
    setSending(true);
    try {
      await onSubmit();
    } finally {
      setSending(false); // `busy` keeps it at the end while the next page loads
      setX(0);
    }
  }

  function down(event: PointerEvent<HTMLButtonElement>) {
    if (locked || !track.current) return;
    dragged.current = false;
    start.current = { x: event.clientX, max: track.current.clientWidth - KNOB, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const from = start.current;
    if (!from) return;
    const distance = event.clientX - from.x;
    if (!from.moved && Math.abs(distance) < 4) return;
    from.moved = true;
    setDragging(true);
    setX(Math.min(1, Math.max(0, distance / from.max)));
  }
  function up(event: PointerEvent<HTMLButtonElement>) {
    const from = start.current;
    start.current = null;
    if (!from?.moved) return;
    dragged.current = true;
    setDragging(false);
    if (event.type === "pointerup" && (event.clientX - from.x) / from.max > 0.85) void send();
    else setX(0);
  }

  const place = locked ? 1 : x;
  return (
    <div ref={track} className={`m-slide ${dragging ? "" : "m-slide-glide"}`} style={{ "--x": place } as React.CSSProperties}>
      <div className="m-slide-fill" />
      <div className="m-slide-text" aria-hidden="true" style={{ opacity: 1 - place * 1.6 }}>
        <span className="hidden sm:inline">Slide to submit</span>
        <span className="sm:hidden">Submit</span>
      </div>
      <button
        type="button"
        aria-label="Submit application"
        aria-busy={locked}
        disabled={locked}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={() => {
          if (dragged.current) dragged.current = false;
          else void send();
        }}
      >
        <Icon name={locked ? "progress_activity" : "double_arrow"} size={22} className={locked ? "animate-spin" : ""} />
      </button>
    </div>
  );
}
