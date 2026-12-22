import type { ReactNode } from "react";

/**
 * Page frame pieces for logged-in screens.
 *
 * <PageContainer> centres the content and gives it the standard side space.
 * <PageHeader> is the title row at the top of a page: title, short line, and
 *   action buttons on the right (they wrap below the title on phones).
 */
export function PageContainer({
  width = "lg",
  className = "",
  children,
}: {
  /** md = narrow forms and wizards, lg = most pages, xl = wide tables and grids. */
  width?: "md" | "lg" | "xl";
  className?: string;
  children: ReactNode;
}) {
  const max = width === "md" ? "max-w-3xl" : width === "xl" ? "max-w-6xl" : "max-w-5xl";
  // Outer box: the page's side space. Inner box: the centred, width-limited content (as in the prototype pages).
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom, 0px))" }}>
      <div className={`mx-auto w-full ${max} ${className}`}>{children}</div>
    </div>
  );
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
