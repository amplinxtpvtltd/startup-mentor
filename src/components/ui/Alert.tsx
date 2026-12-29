import type { ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * A coloured message box above a form.
 * - `error`   red:   something failed (wrong code, account locked).
 * - `warning` amber: needs attention but is not a failure.
 * - `success` green: something was saved.
 *
 * `role="alert"` makes screen readers read it out as soon as it appears.
 */
const STYLES = {
  error: { box: "bg-error-container/50", text: "text-status-error", icon: "error" },
  warning: { box: "bg-[#ffdcbc]/60", text: "text-[#683d00]", icon: "warning" },
  success: { box: "bg-status-success/10", text: "text-status-success", icon: "check_circle" },
} as const;

export function Alert({
  tone = "error",
  title,
  children,
  icon,
  className = "mb-6",
}: {
  tone?: keyof typeof STYLES;
  /** Short bold line. Optional. */
  title?: string;
  children?: ReactNode;
  /** Override the default icon name. */
  icon?: string;
  className?: string;
}) {
  const style = STYLES[tone];
  return (
    <div role="alert" className={`${style.box} rounded-xl sm:rounded-lg p-3.5 flex items-start gap-2.5 ${className}`}>
      <Icon name={icon ?? style.icon} size={20} filled className={`${style.text} shrink-0 mt-0.5`} />
      <div className={`flex-1 min-w-0 ${style.text}`}>
        {title && <p className="text-label-md leading-snug">{title}</p>}
        {children && <div className={title ? "text-body-sm opacity-90 mt-0.5" : "text-label-md"}>{children}</div>}
      </div>
    </div>
  );
}
