"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * The ⋮ menu of an upcoming session: "Request a new time" / "Request cancellation", or
 * "Withdraw my request" when one is waiting (Mentor PRD M-19). Closes on an outside click and on Esc.
 * Only one menu is open at a time because a click anywhere else closes the others.
 */
export function SessionMoreMenu({
  name,
  hasRequest,
  onReschedule,
  onCancel,
  onWithdraw,
}: {
  name: string;
  hasRequest: boolean;
  onReschedule: (opener: HTMLElement) => void;
  onCancel: (opener: HTMLElement) => void;
  onWithdraw: () => void;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  // The ⋮ button itself, kept in state so it can be handed to the pop-up (which gives focus back to it when it closes).
  const [button, setButton] = useState<HTMLButtonElement | null>(null);

  // While open: close on a click outside and on Esc (focus goes back to the button).
  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button?.focus();
      }
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, button]);

  /** One menu row. The first one takes the focus when the menu opens, so keyboard users can pick with Enter. */
  const item = (first: boolean, icon: string, label: string, tone: string, run: () => void) => (
    <button
      key={label}
      type="button"
      role="menuitem"
      ref={(element) => {
        if (first) element?.focus();
      }}
      onClick={() => {
        setOpen(false);
        run();
      }}
      className={`w-full text-left px-4 py-2.5 text-body-md flex items-center gap-2 hover:bg-surface-container-low ${tone}`}
    >
      <Icon name={icon} size={18} />
      <span>{label}</span>
    </button>
  );

  return (
    <div ref={wrap} className="relative shrink-0">
      <button
        ref={setButton}
        type="button"
        aria-label={`More options for the session with ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="w-10 h-10 rounded-lg flex items-center justify-center bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
      >
        <Icon name="more_vert" size={20} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 w-56 py-1 bg-surface-card rounded-xl shadow-xl border border-border-subtle z-30">
          {hasRequest
            ? item(true, "undo", "Withdraw my request", "text-on-surface", onWithdraw)
            : [
                item(true, "edit_calendar", "Request a new time", "text-on-surface", () => button && onReschedule(button)),
                item(false, "event_busy", "Request cancellation", "text-status-error", () => button && onCancel(button)),
              ]}
        </div>
      )}
    </div>
  );
}
