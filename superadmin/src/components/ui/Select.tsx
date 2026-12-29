import { useId, type ReactNode, type SelectHTMLAttributes } from "react";

/**
 * A labelled drop-down using the same look as `TextField` (the global `.field` style).
 * `className` adds layout classes (width, margin); it never replaces the field look.
 * `options` is a plain list of { value, label } pairs.
 */
export function Select({
  label,
  options,
  placeholder,
  error,
  className = "",
  ...select
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: ReactNode;
  /** Message under the field (hides when empty). */
  error?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  /** First, empty option such as "Select an option". */
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-label-md text-on-surface mb-1.5">
        {label}
      </label>
      <select id={id} className={`field cursor-pointer ${className}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...select}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={`${id}-error`} className="text-body-sm text-status-error mt-1.5">
          {error}
        </p>
      )}
    </div>
  );
}
