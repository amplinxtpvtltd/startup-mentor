"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { tickLastButton } from "@/components/motion/buttonTick";
import { Icon } from "./Icon";

/**
 * A short confirmation at the bottom of the screen ("Message sent", "Saved").
 * It disappears by itself after a few seconds and is announced to screen readers.
 *
 * The portal layouts wrap their pages in `<ToastProvider>`, so any page can do:
 *   const { showToast } = useToast();
 *   showToast("Profile saved");
 */
type ToastTone = "success" | "error";

/**
 * Where the message appears:
 *  - "bottom"    near the screen edge (default).
 *  - "above-bar" higher up, for pages with a fixed save bar at the bottom.
 *  - "center"    centred above the footer tabs (Mentor "Find startups").
 *  - "offer"     centred above the offer bar (Mentor startup profile).
 */
type ToastPosition = "bottom" | "above-bar" | "center" | "offer";

interface ToastApi {
  showToast: (message: string, tone?: ToastTone, position?: ToastPosition) => void;
}

/** How each place looks: where the box sits, the message's own classes, icon size, and how long it stays. */
interface Look {
  box: string;
  toast: string;
  iconSize: number;
  iconFilled: boolean;
  iconClass: string;
  ms: number;
}

const START_TOAST = "px-4 py-2.5 rounded-lg bg-on-surface text-white text-body-md shadow-lg flex items-center gap-2 max-w-[90vw]";
const START_LOOKS: Record<"bottom" | "above-bar", Look> = {
  bottom: { box: "inset-x-0 flex justify-center px-4 bottom-6", toast: START_TOAST, iconSize: 18, iconFilled: true, iconClass: "text-gradient-end", ms: 3000 },
  "above-bar": { box: "inset-x-0 flex justify-center px-4 bottom-24", toast: START_TOAST, iconSize: 18, iconFilled: true, iconClass: "text-gradient-end", ms: 3000 },
};

/** The Mentor portal's default place: full width above the footer tabs on phones, a card at the bottom right on larger screens. */
const MENTOR_LOOK: Look = {
  box: "left-4 right-4 bottom-20 md:left-auto md:right-6 md:bottom-6 md:max-w-sm",
  toast: "px-4 py-3 rounded-xl bg-on-surface text-white shadow-lg text-label-md flex items-center gap-2",
  iconSize: 20,
  iconFilled: false,
  iconClass: "text-gradient-end",
  ms: 4000,
};

const SPECIAL_LOOKS: Record<"center" | "offer", Look> = {
  center: { box: "left-1/2 -translate-x-1/2 bottom-24 md:bottom-8", toast: "px-4 py-3 rounded-lg bg-on-surface text-white text-body-md shadow-lg flex items-center gap-2", iconSize: 18, iconFilled: true, iconClass: "text-secondary-container", ms: 3500 },
  offer: { box: "left-1/2 -translate-x-1/2 bottom-44 md:bottom-8", toast: "px-4 py-3 rounded-xl bg-on-surface text-white text-label-md shadow-lg flex items-center gap-2.5 whitespace-nowrap", iconSize: 20, iconFilled: false, iconClass: "text-secondary-container", ms: 3500 },
};

const ToastContext = createContext<ToastApi | null>(null);

/**
 * `variant="mentor"` uses the Mentor look by default: full width above the footer tabs on phones, a card at
 * the bottom right on larger screens, shown for 4 seconds.
 */
export function ToastProvider({ children, variant = "default" }: { children: ReactNode; variant?: "default" | "mentor" }) {
  const mentor = variant === "mentor";
  const [toast, setToast] = useState<{ message: string; tone: ToastTone; position: ToastPosition; key: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** The look for a place: the special places first, then the Mentor look, then the Startup looks. */
  const lookFor = useCallback((position: ToastPosition): Look => (position === "center" || position === "offer" ? SPECIAL_LOOKS[position] : mentor ? MENTOR_LOOK : START_LOOKS[position]), [mentor]);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "success", position: ToastPosition = "bottom") => {
      if (tone === "success") tickLastButton(); // the button that was pressed for this shows a short tick
      clearTimeout(timer.current);
      setToast({ message, tone, position, key: Date.now() });
      timer.current = setTimeout(() => setToast(null), lookFor(position).ms);
    },
    [lookFor],
  );

  // Never leave a timer running after the layout is gone.
  useEffect(() => () => clearTimeout(timer.current), []);

  const look = toast ? lookFor(toast.position) : null;

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* role="status" + aria-live: screen readers read the message when it appears. */}
      <div role="status" aria-live="polite" className={`pointer-events-none fixed z-[70] ${look?.box ?? "inset-x-0 bottom-6"}`}>
        {toast && look && (
          <div key={toast.key} className={look.toast}>
            <Icon name={toast.tone === "success" ? "check_circle" : "error"} size={look.iconSize} filled={look.iconFilled} className={toast.tone === "success" ? look.iconClass : "text-error-container"} />
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside a ToastProvider");
  return value;
}
