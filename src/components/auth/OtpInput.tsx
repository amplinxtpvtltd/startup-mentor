"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { OTP_LENGTH } from "@/lib/validation";

/**
 * The row of six one-digit boxes for a one-time code.
 *
 * `value` is an array with one entry per box ("" when empty), so a gap in the
 * middle (after Backspace) keeps its place.
 *
 * What it handles for the person:
 * - Typing a digit moves to the next box.
 * - Backspace on an empty box clears and moves to the previous box.
 * - Left / Right arrows move between boxes.
 * - Pasting a code fills the boxes from the current one.
 * - Phone / email autofill of the whole code (the first box has autocomplete="one-time-code").
 * - Only digits are accepted; everything else is dropped.
 */
export function OtpInput({
  value,
  onChange,
  invalid = false,
  disabled = false,
  legend = "Enter the 6-digit verification code",
}: {
  value: string[];
  onChange: (next: string[]) => void;
  /** Red boxes with a small shake (wrong code). */
  invalid?: boolean;
  disabled?: boolean;
  /** Read out by screen readers as the name of the group. */
  legend?: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  /** Puts `digits` into the boxes starting at `start`, then moves focus to the next empty spot. */
  function fillFrom(start: number, digits: string) {
    const next = [...value];
    for (let offset = 0; offset < digits.length && start + offset < OTP_LENGTH; offset += 1) {
      next[start + offset] = digits.charAt(offset);
    }
    onChange(next);
    refs.current[Math.min(start + digits.length, OTP_LENGTH - 1)]?.focus();
  }

  function handleInput(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      // The person deleted the digit: just clear this box.
      const next = [...value];
      next[index] = "";
      onChange(next);
      return;
    }
    fillFrom(index, digits);
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !value[index] && index > 0) {
      event.preventDefault();
      const next = [...value];
      next[index - 1] = "";
      onChange(next);
      refs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      refs.current[index + 1]?.focus();
    }
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (digits) fillFrom(index, digits);
  }

  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="grid grid-cols-6 gap-2 sm:gap-2.5 justify-items-center">
        {Array.from({ length: OTP_LENGTH }, (_, index) => (
          <input
            key={index}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="text"
            inputMode="numeric"
            // No maxLength: autofill may insert all six digits into the first box; handleInput splits them.
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
            aria-invalid={invalid ? true : undefined}
            disabled={disabled}
            value={value[index] ?? ""}
            onChange={(event) => handleInput(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={(event) => handlePaste(index, event)}
            onFocus={(event) => event.target.select()}
            className={`otp-box ${value[index] ? "filled" : ""}`}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** An empty code (six blank boxes). */
export const emptyOtp = (): string[] => Array.from({ length: OTP_LENGTH }, () => "");

/** Turns the six boxes into one string, e.g. "842619". */
export const otpToString = (value: string[]): string => value.join("");

/** Turns a string like "842619" into six boxes. Used to prefill the demo code. */
export const otpFromString = (code: string): string[] =>
  Array.from({ length: OTP_LENGTH }, (_, index) => code.charAt(index));
