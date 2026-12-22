/** A thin line with a small centred caption ("or log in with email"). */
export function Divider({ children }: { children: string }) {
  return (
    <div className="relative my-6 flex items-center justify-center">
      <div className="w-full h-px bg-border-subtle" />
      <span className="absolute bg-surface sm:bg-surface-card px-3 text-label-sm text-text-caption uppercase tracking-wider select-none">
        {children}
      </span>
    </div>
  );
}
