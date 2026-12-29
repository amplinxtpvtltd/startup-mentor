import { passwordScore } from "@/lib/validation";

/**
 * The 4-bar strength meter under a new-password field.
 * Score 0 to 4 comes from `passwordScore` (8+ characters, uppercase, number, symbol).
 * The coloured bars are decoration; the written label ("Weak", "Strong") is
 * announced politely to screen readers as the person types.
 */
const LEVELS = [
  { label: "", bar: "bg-border-subtle", text: "text-text-caption" },
  { label: "Weak", bar: "bg-status-error", text: "text-status-error" },
  { label: "Fair", bar: "bg-status-warning", text: "text-status-warning" },
  { label: "Good", bar: "bg-status-warning", text: "text-status-warning" },
  { label: "Strong", bar: "bg-status-success", text: "text-status-success" },
] as const;

export function PasswordStrength({ value, describedById }: { value: string; describedById?: string }) {
  const score = value ? passwordScore(value) : 0;
  const level = LEVELS[score] ?? LEVELS[0];

  return (
    <div className="mt-2" aria-live="polite">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={`h-1 rounded-full transition-colors ${index < score ? level.bar : "bg-border-subtle"}`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between mt-1.5">
        <span id={describedById} className="text-body-sm text-text-caption">
          Min 8 chars, 1 uppercase, 1 number, 1 symbol
        </span>
        <span className={`text-label-sm ${level.text}`}>{level.label}</span>
      </div>
    </div>
  );
}
