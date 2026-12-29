import type { ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * What a list shows when it has nothing yet (or a filter matches nothing).
 * Always say what is missing and, when possible, what to do next (`action`).
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-4">
      <span className="w-14 h-14 rounded-full bg-surface-container-low text-primary-container flex items-center justify-center mb-3">
        <Icon name={icon} size={28} />
      </span>
      <h3 className="text-title text-text-heading">{title}</h3>
      {description && <p className="text-body-md text-text-caption mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
