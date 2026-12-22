/**
 * A thin progress line (profile completeness, upload progress).
 * `value` is 0 to 100. `label` is the text read out by screen readers.
 */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-1.5 rounded-full bg-border-subtle overflow-hidden"
    >
      <div className="h-full rounded-full bg-linear-to-r from-gradient-start to-gradient-end transition-[width]" style={{ width: `${percent}%` }} />
    </div>
  );
}
