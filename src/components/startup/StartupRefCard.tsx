/**
 * Small card at the top right of Startup pages: the startup's initials, its name
 * and the reference ID ("Ref AECO-2026-00001"). Used by Application & Selection
 * and Onboarding.
 */
export function StartupRefCard({ name, refId }: { name: string; refId: string }) {
  // Two-letter monogram from the first letters of the words in the name ("BuildMatrix AI" -> "BA").
  const monogram = name
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex items-center gap-3 p-2.5 pr-4 bg-surface-card border border-border-subtle rounded-xl self-start md:self-auto">
      <span aria-hidden="true" className="w-10 h-10 rounded-lg bg-primary-container text-on-primary text-title flex items-center justify-center shrink-0">
        {monogram}
      </span>
      <span className="min-w-0">
        <span className="block text-label-md text-text-heading truncate">{name}</span>
        <span className="block text-body-sm text-text-caption">
          Ref <span className="text-primary select-all">{refId}</span>
        </span>
      </span>
    </div>
  );
}
