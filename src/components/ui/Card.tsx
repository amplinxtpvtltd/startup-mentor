import type { HTMLAttributes, ReactNode } from "react";

/**
 * The white rounded box used for every block of content on a page.
 * `padding="none"` is for cards whose content brings its own spacing (lists, tables).
 * Any extra attribute (id, aria-labelledby, data-*) is passed through to the box.
 */
export function Card({
  padding = "md",
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  padding?: "none" | "sm" | "md";
  children: ReactNode;
}) {
  const pad = padding === "none" ? "" : padding === "sm" ? "p-4" : "p-4 sm:p-6";
  return (
    <div className={`bg-surface-card rounded-xl border border-border-subtle shadow-sm ${pad} ${className}`} {...rest}>
      {children}
    </div>
  );
}

/** Heading row of a card: title on the left, optional action (button or link) on the right. */
export function CardHeader({ title, action, icon }: { title: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <h2 className="flex items-center gap-2 text-title text-text-heading">
        {icon}
        {title}
      </h2>
      {action}
    </div>
  );
}
