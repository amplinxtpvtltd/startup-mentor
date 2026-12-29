"use client";

/**
 * The "⋮" actions menu of one list row (Users, Cohorts, Team and roles).
 *
 * A 44 px button that opens a small list of entries under it (or above it when the row is
 * near the bottom of the screen). Each entry is either a link (View) or an action button
 * (Approve, Disable, Deactivate...). The parent decides which entries a row gets.
 *
 * Accessibility: the button says which row it is for (`label`) and whether the menu is
 * open; the first entry takes focus on open; ↑ / ↓ move between entries (wrapping around);
 * Esc closes and returns focus to the button. A click outside, a scroll or a choice closes it.
 */
import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "./Icon";

/** One menu entry: a link (has `href`) or an action (has `onSelect`). `icon` is optional. */
export type RowMenuItem =
  | { label: string; icon?: string; href: string }
  | {
      label: string;
      icon?: string;
      onSelect: () => void;
      /** Red text for destructive entries (Block, Disable, Deactivate). */
      danger?: boolean;
    };

/** Rough height of one entry, used to decide whether the menu fits below the button. */
const ENTRY_HEIGHT = 48;

const ENTRY_CLASS =
  "w-full flex items-center gap-2.5 px-4 min-h-11 py-2 text-left text-body-md hover:bg-surface-container-low focus:bg-surface-container-low focus:outline-hidden";

export function RowMenu({
  label,
  items,
  disabled = false,
  className = "",
}: {
  /** Names the row for screen readers, e.g. "Actions for Riya Menon". */
  label: string;
  items: RowMenuItem[];
  /** Locks the button while a change for this list is being saved. */
  disabled?: boolean;
  /** Layout classes for the wrapper (e.g. negative margins on mobile cards). */
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // While open: focus the first entry; outside click, Esc and scroll close the menu.
  useEffect(() => {
    if (!open) return;
    wrapRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  /** Opens the menu above the button when there is no room below it. */
  function toggle() {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setAbove(rect.bottom + ENTRY_HEIGHT * items.length + 16 > window.innerHeight);
    }
    setOpen((value) => !value);
  }

  /** ↑ / ↓ move focus between entries (wrapping around). */
  function onMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const entries = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]"));
    const index = entries.indexOf(document.activeElement as HTMLElement);
    const next = entries[(index + (event.key === "ArrowDown" ? 1 : -1) + entries.length) % entries.length];
    next?.focus();
  }

  return (
    <div ref={wrapRef} className={`relative inline-block ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={toggle}
        className="w-11 h-11 rounded-lg inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50"
      >
        <Icon name="more_vert" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKey}
          // Opening below slides down; opening above slides up.
          className={`absolute right-0 z-40 min-w-48 bg-surface-card rounded-lg border border-border-subtle shadow-xl py-1 text-left ${
            above ? "bottom-full mb-1 animate-up" : "top-full mt-1 animate-down"
          }`}
        >
          {items.map((item) =>
            "href" in item ? (
              <Link key={item.label} href={item.href} role="menuitem" className={`${ENTRY_CLASS} text-on-surface`}>
                {item.icon && <Icon name={item.icon} size={18} />}
                <span>{item.label}</span>
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`${ENTRY_CLASS} ${item.danger ? "text-status-error" : "text-on-surface"}`}
              >
                {item.icon && <Icon name={item.icon} size={18} />}
                <span>{item.label}</span>
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
