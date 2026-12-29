"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * A pop-up built on the browser's own <dialog> element.
 *
 * What the browser gives us for free (and why we use it):
 *  - Tab stays inside the pop-up, and the page behind cannot be clicked.
 *  - The Esc key closes it.
 *  - Focus returns to the button that opened it.
 *
 * Looks: a centred card on tablets and desktops, a bottom sheet on phones.
 *
 * Usage: keep `open` in the page's state.
 *   <Modal open={open} onClose={() => setOpen(false)} title="Remove file?" icon="delete">…</Modal>
 *
 * The content is only mounted while the pop-up is open, so forms inside start
 * fresh every time. Clicking the dimmed area outside closes it (unless `dismissible={false}`).
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  icon,
  size = "md",
  dismissible = true,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Small grey line under the title. */
  description?: ReactNode;
  /** Material Symbols icon name shown in a tile next to the title. */
  icon?: string;
  size?: "sm" | "md" | "lg";
  /** false = Esc and outside clicks do not close it (use for unsaved, important steps). */
  dismissible?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Open / close the native dialog when `open` changes.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Stop the page behind from scrolling while the pop-up is open.
  useEffect(() => {
    if (!open) return;
    document.body.classList.add("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, [open]);

  const width = size === "sm" ? "sm:max-w-sm" : size === "lg" ? "sm:max-w-2xl" : "sm:max-w-md";

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Esc key: let our state close it (and block it when not dismissible).
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      // A click on the dialog element itself (not its content) is a click on the dimmed backdrop.
      onClick={(event) => {
        if (dismissible && event.target === ref.current) onClose();
      }}
      className={`m-0 mt-auto sm:m-auto w-full max-w-none ${width} max-h-[100dvh] p-0 bg-transparent text-on-surface backdrop:bg-on-surface/40 overflow-visible`}
    >
      {open && (
        <div
          className="bg-surface-card rounded-t-2xl sm:rounded-2xl shadow-2xl p-4 sm:p-6 max-h-[90dvh] overflow-y-auto animate-sheet sm:animate-pop"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="flex items-start gap-3">
            {icon && (
              <span className="w-10 h-10 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center shrink-0">
                <Icon name={icon} size={22} />
              </span>
            )}
            <div className="flex-1 min-w-0">
              <h2 id={titleId} className="text-headline-sm text-text-heading">
                {title}
              </h2>
              {description && <p className="text-body-sm text-text-caption mt-0.5">{description}</p>}
            </div>
            {dismissible && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-10 h-10 -mt-1 -mr-1 rounded-lg flex items-center justify-center text-text-caption hover:bg-surface-container-low shrink-0"
              >
                <Icon name="close" />
              </button>
            )}
          </div>
          <div className="mt-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}
