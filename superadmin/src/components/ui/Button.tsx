import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { Icon } from "./Icon";

/**
 * Everyday buttons for logged-in pages (not full width unless you add `w-full`).
 *
 *   primary   blue, the main action on a screen
 *   secondary white with a border, the "other" action (Cancel, Back)
 *   danger    red outline, destructive actions (Remove, Withdraw)
 *   ghost     no border, for low-key actions
 *
 * `Button` is a <button>; `ButtonLink` looks the same but is a link to another page.
 * Both are 44px tall (easy to tap). `loading` shows a spinner and blocks double clicks.
 */
type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "bg-primary-container hover:bg-primary-hover text-on-primary shadow-sm",
  secondary: "bg-surface-card border border-border-subtle text-on-surface hover:bg-surface-container-low",
  danger: "bg-surface-card border border-status-error/40 text-status-error hover:bg-error-container/40",
  ghost: "text-primary-container hover:bg-surface-container-low",
};

const BASE_CLASS =
  "h-11 px-5 rounded-lg text-label-md inline-flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed";

export function Button({
  variant = "primary",
  icon,
  loading = false,
  className = "",
  disabled,
  type = "button",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  /** Material Symbols icon name shown before the text. */
  icon?: string;
  loading?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`${BASE_CLASS} ${VARIANT_CLASS[variant]} ${className}`}
      {...rest}
    >
      {loading ? <Icon name="progress_activity" size={18} className="animate-spin" /> : icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  icon,
  className = "",
  children,
  ...rest
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; icon?: string }) {
  return (
    <Link className={`${BASE_CLASS} ${VARIANT_CLASS[variant]} ${className}`} {...rest}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </Link>
  );
}

/**
 * The main blue action button (Login, Create account, Verify...).
 * Full width, 48px tall on phones and 42px on desktop, like the prototype.
 *
 * - `loading` disables the button and swaps the arrow for a spinner while the
 *   server answers. This also stops double submits.
 * - Pass `icon={null}` for no trailing arrow.
 */
export function PrimaryButton({
  children,
  loading = false,
  icon = "arrow_forward",
  className = "",
  disabled,
  type = "submit",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  icon?: string | null;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`w-full h-12 sm:h-[42px] rounded-xl sm:rounded-lg bg-primary-container hover:bg-primary-hover active:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-md sm:shadow-sm transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
      {...rest}
    >
      <span>{children}</span>
      {loading ? (
        <Icon name="progress_activity" size={18} className="animate-spin" />
      ) : (
        icon && <Icon name={icon} size={18} />
      )}
    </button>
  );
}
