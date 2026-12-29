import { useId, type ReactNode, type TextareaHTMLAttributes } from "react";

/**
 * A labelled multi-line text box with an error line and an optional "12 / 500" counter.
 * Pass `maxLength` and the counter shows `value.length / maxLength` (needs `value`).
 */
export function Textarea({
  label,
  error,
  hint,
  showCount = false,
  rows = 4,
  className = "",
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: ReactNode;
  error?: string;
  hint?: string;
  showCount?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  const length = typeof rest.value === "string" ? rest.value.length : 0;

  return (
    <div>
      <label htmlFor={id} className="block text-label-md text-on-surface mb-1.5">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full rounded-xl sm:rounded-lg border bg-surface-card px-3.5 py-2.5 text-body-md text-text-heading placeholder:text-text-caption/70 shadow-sm outline-none resize-y transition focus:border-primary-container focus:ring-1 focus:ring-primary-container ${
          error ? "border-status-error ring-1 ring-status-error bg-error-container/20" : "border-border-subtle"
        } ${className}`}
        {...rest}
      />
      <div className="flex items-start justify-between gap-2 mt-1.5">
        <div className="min-w-0">
          {error ? (
            <p id={errorId} className="text-body-sm text-status-error">
              {error}
            </p>
          ) : (
            hint && (
              <p id={hintId} className="text-body-sm text-text-caption">
                {hint}
              </p>
            )
          )}
        </div>
        {showCount && rest.maxLength !== undefined && (
          <p className="text-body-sm text-text-caption ml-auto shrink-0">
            {length} / {rest.maxLength}
          </p>
        )}
      </div>
    </div>
  );
}
