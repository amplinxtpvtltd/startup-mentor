import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * Decision buttons of a detail page (prototype action bar).
 * Website: a white bar under the content, buttons right-aligned.
 * Phone: fixed to the bottom of the screen, full-width buttons, main action on top
 * (detail pages have no footer tabs, so it sits at bottom-0). `spacerClass` reserves the
 * same height at the end of the page so the bar never hides content.
 */
export function ActionBar({ children, spacerClass = "h-40" }: { children: ReactNode; spacerClass?: string }) {
  return (
    <>
      <div
        className="fixed lg:static bottom-0 inset-x-0 z-30 bg-surface-card border-t border-border-subtle lg:border lg:rounded-xl lg:shadow-sm p-4 lg:mt-6 shadow-[0_-4px_12px_rgba(26,28,32,0.08)] flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-end gap-2 lg:gap-3"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))" }}
      >
        {children}
      </div>
      <div aria-hidden="true" className={`lg:hidden ${spacerClass}`} />
    </>
  );
}

type BarVariant = "primary" | "outline" | "reject";

const BAR_CLASS: Record<BarVariant, string> = {
  primary: "bg-primary-container hover:bg-primary-hover text-on-primary",
  outline: "border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft",
  // Red outline on phones, solid red on the website (prototype).
  reject:
    "border border-status-error text-status-error bg-surface-card hover:bg-error-container lg:border-0 lg:bg-status-error lg:text-white lg:hover:bg-on-error-container",
};

/** One action bar button. Pass order classes in `className` (e.g. "order-1 lg:order-3": top on phones, right on the website). */
export function BarButton({
  variant,
  loading = false,
  className = "",
  disabled,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant: BarVariant; loading?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading}
      className={`w-full lg:w-auto h-12 lg:h-11 px-6 rounded-lg text-label-md whitespace-nowrap inline-flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed ${BAR_CLASS[variant]} ${className}`}
      {...rest}
    >
      {loading && <Icon name="progress_activity" size={18} className="animate-spin" />}
      {children}
    </button>
  );
}
