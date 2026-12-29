"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { useGlide } from "@/components/motion/useGlide";

/**
 * A two-or-more option switch, drawn as a row of chips (the selected one is raised and white).
 * Used for the Startup / Mentor switch and the Personal / Company email type.
 *
 * Built as an accessible "radio group":
 * - Only the selected chip is reachable with Tab; Left / Right arrows move the choice.
 * - Screen readers announce each chip as "radio, checked / not checked".
 *
 * `disabled` freezes the switch while a page change is loading.
 */
export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  disabled = false,
  hideLegend = false,
}: {
  /** Name of the group, read by screen readers (and shown above unless `hideLegend`). */
  legend: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  hideLegend?: boolean;
}) {
  const legendId = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const group = useRef<HTMLDivElement>(null);
  useGlide(group, `switch:${legend}`, value); // the white chip slides to the new choice

  /** Left / Right (and Up / Down) arrows pick the previous / next option and move focus to it. */
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
    const backward = event.key === "ArrowLeft" || event.key === "ArrowUp";
    if (!forward && !backward) return;
    event.preventDefault();
    const nextIndex = (index + (forward ? 1 : -1) + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;
    onChange(next.value);
    refs.current[nextIndex]?.focus();
  }

  return (
    <div>
      <span id={legendId} className={hideLegend ? "sr-only" : "block text-label-md text-on-surface mb-1.5"}>
        {legend}
      </span>
      <div
        ref={group}
        role="radiogroup"
        aria-labelledby={legendId}
        className="grid gap-1 p-1 rounded-xl sm:rounded-lg bg-surface-container"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((option, index) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              ref={(element) => {
                refs.current[index] = element;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`h-10 sm:h-9 rounded-lg sm:rounded-md text-label-md transition-all disabled:cursor-wait ${
                selected
                  ? "glide-on [--glide-bg:#fff] [--glide-shadow:0_1px_2px_rgba(0,0,0,0.08)] text-primary-container"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
