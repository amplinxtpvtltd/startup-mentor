/**
 * The AECO Collective logo mark: a building on a blue square.
 * `size` is the tile size in pixels (the icon inside scales with it).
 */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="rounded-lg bg-linear-to-br from-primary to-primary-container flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        className="text-on-primary"
        style={{ width: size / 2, height: size / 2 }}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.2"
        viewBox="0 0 24 24"
      >
        <path d="M3 21h18" />
        <path d="M5 21V7l8-4v18" />
        <path d="M19 21V11l-6-4" />
        <path d="M9 9v.01" />
        <path d="M9 13v.01" />
        <path d="M9 17v.01" />
      </svg>
    </span>
  );
}
