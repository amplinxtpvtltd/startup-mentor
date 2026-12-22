"use client";

import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Icon } from "./Icon";
import { PasswordStrength } from "./PasswordStrength";

/**
 * A password input with a show / hide eye button.
 *
 * - `showStrength` adds the strength meter and the rules line (new passwords only).
 * - `labelCaps` uses the small upper-case label of the login screen.
 * - The password is never written to the page address, storage or the console.
 * - `maxLength` is 128 so a huge paste cannot be sent to the server.
 */
export function PasswordField({
  label,
  error,
  showStrength = false,
  labelCaps = false,
  belowInput,
  value,
  ...input
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value"> & {
  label: ReactNode;
  value: string;
  error?: string;
  showStrength?: boolean;
  labelCaps?: boolean;
  /** Extra content under the field (e.g. the "Forgot password?" link). */
  belowInput?: ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const rulesId = `${id}-rules`;
  const [visible, setVisible] = useState(false);
  const describedBy = [error ? errorId : null, showStrength ? rulesId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      <label
        htmlFor={id}
        className={
          labelCaps
            ? "block text-label-sm uppercase tracking-wider text-on-surface mb-1.5"
            : "block text-label-md text-on-surface mb-1.5"
        }
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          maxLength={128}
          className="field !pr-12"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...input}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute right-0 top-0 w-12 h-12 sm:h-[42px] flex items-center justify-center text-text-caption hover:text-primary transition-colors"
        >
          <Icon name={visible ? "visibility_off" : "visibility"} size={20} />
        </button>
      </div>
      {showStrength && <PasswordStrength value={value} describedById={rulesId} />}
      {error && (
        <p id={errorId} className="text-body-sm text-status-error mt-1.5">
          {error}
        </p>
      )}
      {belowInput}
    </div>
  );
}
