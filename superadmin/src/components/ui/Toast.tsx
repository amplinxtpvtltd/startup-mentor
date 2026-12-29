"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * A short confirmation at the bottom of the screen ("Request accepted", "Saved").
 * It disappears by itself after 3.5 seconds and is announced to screen readers.
 *
 * The panel shell wraps every page in <ToastProvider>, so any client component can do:
 *   const { showToast } = useToast();
 *   showToast("Invitation sent");
 *
 * On phones it sits above the footer tabs (bottom-20); on the website, bottom right.
 */
type ToastTone = "success" | "error";

interface ToastApi {
  showToast: (message: string, tone?: ToastTone) => void;
}

const SHOW_MS = 3500;

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; tone: ToastTone; key: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Show a message; a new one replaces the old and restarts the timer.
  const showToast = useCallback((message: string, tone: ToastTone = "success") => {
    clearTimeout(timer.current);
    setToast({ message, tone, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), SHOW_MS);
  }, []);

  // Never leave a timer running after the shell is gone.
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* aria-live region: screen readers read the message when it appears. */}
      <div aria-live="polite" className="pointer-events-none fixed z-[70] left-4 right-4 bottom-20 lg:left-auto lg:right-6 lg:bottom-6 lg:max-w-sm flex justify-center">
        {toast && (
          <div key={toast.key} className="px-4 py-3 rounded-xl bg-on-surface text-white text-label-md shadow-lg flex items-center gap-2 animate-up">
            <Icon
              name={toast.tone === "success" ? "check_circle" : "error"}
              size={20}
              filled
              className={toast.tone === "success" ? "text-gradient-end" : "text-error-container"}
            />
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
