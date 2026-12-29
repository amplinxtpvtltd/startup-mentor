import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * Small form pieces shared by the Applications pop-ups (prototype look):
 *  - ModalFooter: Cancel + main button; stacked on phones, right-aligned with a top line on wider screens.
 *  - SubmitButton: the main pop-up button (blue, or solid red for Reject).
 *  - OptionCard: a radio choice drawn as a bordered row, highlighted when chosen.
 *  - CheckRow: a labelled checkbox row (documents to request / reject).
 */

export function ModalFooter({ onCancel, children }: { onCancel: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:justify-end gap-1 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
      <button
        type="button"
        onClick={onCancel}
        className="h-12 sm:h-11 px-5 rounded-lg text-label-md text-primary-container hover:bg-primary-soft sm:border sm:border-primary-container sm:bg-surface-card"
      >
        Cancel
      </button>
      {children}
    </div>
  );
}

export function SubmitButton({ danger = false, loading = false, disabled = false, children }: { danger?: boolean; loading?: boolean; disabled?: boolean; children: ReactNode }) {
  const tone = danger ? "bg-status-error hover:bg-on-error-container text-white" : "bg-primary-container hover:bg-primary-hover text-on-primary";
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      aria-busy={loading}
      className={`h-12 sm:h-11 px-6 rounded-lg text-label-md inline-flex items-center justify-center gap-2 disabled:bg-disabled-bg disabled:text-disabled-text disabled:cursor-not-allowed ${tone}`}
    >
      {loading && <Icon name="progress_activity" size={18} className="animate-spin" />}
      {children}
    </button>
  );
}

export function OptionCard({
  name,
  value,
  checked,
  onChange,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label
      className={`flex items-center gap-3 p-3 min-h-11 rounded-lg border cursor-pointer ${
        checked ? "border-primary-container bg-primary-soft" : "border-outline-variant bg-surface-card hover:bg-surface-container-low"
      }`}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="w-4 h-4 accent-primary-container" />
      <span className="text-label-md text-on-surface">{children}</span>
    </label>
  );
}

export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 min-h-11 cursor-pointer text-body-md text-on-surface">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 rounded-sm accent-primary-container" />
      <span>{children}</span>
    </label>
  );
}
