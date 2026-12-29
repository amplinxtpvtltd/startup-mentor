import type { ReactNode } from "react";

/**
 * A small status pill ("Pending", "Accepted", "Scheduled").
 *
 * Tones follow Superadmin PRD §7:
 *   amber = pending / warning · green = done · grey = closed · blue = scheduled · red = error / rejected.
 * The words always say the status too, so meaning never depends on colour alone.
 * `dot` adds a small coloured dot before the text.
 */
const TONES = {
  amber: "bg-amber-bg text-amber-text",
  green: "bg-green-bg text-green-text",
  grey: "bg-grey-bg text-grey-text",
  blue: "bg-blue-bg text-blue-text",
  red: "bg-error-container text-on-error-container",
  navy: "bg-primary-soft text-primary-container",
} as const;

const DOTS: Record<keyof typeof TONES, string> = {
  amber: "bg-amber-text",
  green: "bg-green-text",
  grey: "bg-grey-text",
  blue: "bg-blue-text",
  red: "bg-status-error",
  navy: "bg-primary-container",
};

export type BadgeTone = keyof typeof TONES;

export function Badge({
  tone = "grey",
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
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-sm whitespace-nowrap ${TONES[tone]} ${className}`}>
      {dot && <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${DOTS[tone]}`} />}
      {children}
    </span>
  );
}
