import type { ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * A coloured message box (form errors, lock notices, result banners).
 *   error   red    something failed (wrong code, account locked)
 *   warning amber  needs attention but is not a failure ("Link missing")
 *   success green  an action finished ("Invitation sent")
 *   info    blue   a neutral note
 *
 * Errors use role="alert" (read out at once); the others use role="status" (polite).
 */
const STYLES = {
  error: { box: "bg-error-container", text: "text-on-error-container", icon: "error" },
  warning: { box: "bg-amber-bg", text: "text-amber-text", icon: "warning" },
  success: { box: "bg-green-bg", text: "text-green-text", icon: "check_circle" },
  info: { box: "bg-blue-bg", text: "text-blue-text", icon: "info" },
} as const;

export type AlertTone = keyof typeof STYLES;

export function Alert({
  tone = "error",
  title,
  children,
  icon,
  className = "mb-6",
}: {
  tone?: AlertTone;
  /** Short bold line. Optional. */
  title?: string;
  children?: ReactNode;
  /** Override the default icon name. */
  icon?: string;
  className?: string;
}) {
  const style = STYLES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`${style.box} rounded-lg p-3.5 flex items-start gap-2.5 ${className}`}>
      <Icon name={icon ?? style.icon} size={20} filled className={`${style.text} shrink-0 mt-0.5`} />
      <div className={`flex-1 min-w-0 ${style.text}`}>
        {title && <p className="text-label-md leading-snug">{title}</p>}
        {children && <div className={title ? "text-body-sm opacity-90 mt-0.5" : "text-label-md"}>{children}</div>}
      </div>
    </div>
  );
}
