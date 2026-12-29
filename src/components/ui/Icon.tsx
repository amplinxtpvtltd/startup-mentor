/**
 * A Material Symbols icon (the icon font is loaded in `app/layout.tsx`).
 * `name` is the icon's name on https://fonts.google.com/icons.
 * Icons are decoration only, so they are hidden from screen readers:
 * put the meaning in nearby text or in an `aria-label` on the button.
 */
export function Icon({
  name,
  size = 20,
  filled = false,
  className = "",
}: {
  name: string;
  /** Size in pixels. */
  size?: number;
  /** Filled style instead of outlined. */
  filled?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-icon={name} // lets motion.css animate one kind of icon (arrows, bell)
      className={`material-symbols-outlined ${filled ? "icon-fill" : ""} ${className}`}
      style={{ fontSize: size }}
    >
      {name}
    </span>
  );
}
