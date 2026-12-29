import Link from "next/link";
import { useId } from "react";
import { LEGAL_PATHS } from "@/lib/auth/routes";

/**
 * "I agree to the Terms of Use and Privacy Policy" checkbox.
 * It starts unticked on purpose: consent must be an active choice.
 * The server stores the consent together with the time it was given (DPDP Act 2023).
 */
export function TermsCheckbox({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="pt-1">
      <label className="flex items-start gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="mt-0.5 w-4 h-4 rounded cursor-pointer accent-primary-container"
        />
        <span className="text-body-sm text-on-surface leading-snug select-none">
          I agree to the{" "}
          <Link href={LEGAL_PATHS.terms} prefetch={false} className="underline hover:text-primary">
            Terms of Use
          </Link>{" "}
          and{" "}
          <Link href={LEGAL_PATHS.privacy} prefetch={false} className="underline hover:text-primary">
            Privacy Policy
          </Link>
        </span>
      </label>
      {error && (
        <p id={errorId} className="text-body-sm text-status-error mt-1.5">
          {error}
        </p>
      )}
    </div>
  );
}
