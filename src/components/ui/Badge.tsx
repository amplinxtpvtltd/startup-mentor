import type { ReactNode } from "react";

/**
 * A small status pill ("Active", "Under review", "Pro bono").
 * Colour tells the status, and the words always say it too, so meaning never
 * depends on colour alone.
 *
 * `dot` adds a small coloured dot before the text.
 */
const TONES = {
  success: "bg-status-success/10 text-status-success",
  warning: "bg-warning-container text-status-warning",
  error: "bg-error-container text-status-error",
  info: "bg-surface-container-high text-primary-container",
  neutral: "bg-surface-container text-on-surface-variant",
  purple: "bg-purple-50 text-purple-700",
} as const;

const DOTS: Record<keyof typeof TONES, string> = {
  success: "bg-status-success",
  warning: "bg-status-warning",
  error: "bg-status-error",
  info: "bg-primary-container",
  neutral: "bg-on-surface-variant",
  purple: "bg-purple-600",
};

export type BadgeTone = keyof typeof TONES;

export function Badge({
  tone = "neutral",
  dot = false,
  children,
  className = "",
}: {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-label-sm whitespace-nowrap ${TONES[tone]} ${className}`}>
      {dot && <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${DOTS[tone]}`} />}
      {children}
    </span>
  );
}
