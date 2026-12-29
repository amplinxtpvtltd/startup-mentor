import type { ReactNode } from "react";

/**
 * Page frame pieces for panel screens.
 *
 * The panel shell (`AdminShell`) already gives the content area its side and bottom
 * space. <PageContainer> only limits the width, left-aligned next to the sidebar,
 * as in the prototype (`max-w-5xl`, no centring).
 * <PageHeader> is the title row: the page title appears ONCE, here (decided 9 Dec 2026:
 * no page title in the top bar), with a short line and action buttons on the right.
 */
export function PageContainer({
  width = "lg",
  className = "",
  children,
}: {
  /** md = narrow forms, lg = most pages, xl = wide tables. */
  width?: "md" | "lg" | "xl";
  className?: string;
  children: ReactNode;
}) {
  const max = width === "md" ? "max-w-3xl" : width === "xl" ? "max-w-7xl" : "max-w-5xl";
  return <div className={`w-full ${max} ${className}`}>{children}</div>;
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-6">
      <div className="min-w-0">
        <h1 className="text-headline-md text-text-heading">{title}</h1>
        {description && <p className="text-body-md text-text-caption mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
