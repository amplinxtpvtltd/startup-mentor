import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * A labelled text input with its own error line.
 *
 * Accessibility: the label is tied to the input (`htmlFor`), the error text is
 * tied to the input (`aria-describedby`) and the input is marked
 * `aria-invalid` while there is an error.
 *
 * Props:
 * - `error`     message to show under the field (hides when empty).
 * - `hint`      grey help text under the field.
 * - `labelNote` small grey note on the right of the label ("From Google · editable").
 * - `trailingIcon` icon shown inside the right edge (pencil, lock).
 * - `errorExtra` extra content after the error text (e.g. a "Login instead?" link).
 */
export function TextField({
  label,
  error,
  hint,
  labelNote,
  trailingIcon,
  errorExtra,
  className = "",
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
  error?: string;
  hint?: string;
  labelNote?: string;
  trailingIcon?: string;
  errorExtra?: ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      <label htmlFor={id} className="flex items-center justify-between text-label-md text-on-surface mb-1.5">
        <span>{label}</span>
        {labelNote && <span className="text-body-sm text-text-caption font-normal">{labelNote}</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          className={`field ${trailingIcon ? "!pr-11" : ""} ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...input}
        />
        {trailingIcon && (
          <Icon
            name={trailingIcon}
            size={18}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-caption pointer-events-none"
          />
        )}
      </div>
      {hint && !error && (
        <p id={hintId} className="text-body-sm text-text-caption mt-1.5">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-body-sm text-status-error mt-1.5">
          {error}
          {errorExtra}
        </p>
      )}
    </div>
  );
}
