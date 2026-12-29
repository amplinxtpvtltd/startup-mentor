"use client";

/**
 * Search box for lists searched on the server (Users, Mentors, Applications, Requests,
 * Monitoring). The search text lives in the address (`?q=`); the server page filters.
 *
 * Why the wait: each search is a server round trip, so the text is sent once typing pauses
 * (350 ms), not on every key. Enter sends it at once. `value` is the search in the address;
 * `onSearch` puts the new (trimmed) text into the address — an empty string means "no search".
 *
 * When the address changes from elsewhere (for example "Clear filters"), the box shows the
 * new value. Our own search coming back is ignored, so text typed meanwhile is kept.
 * `maxLength` limits the text in the browser; the server page cuts longer text again.
 */
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

/** Pause after the last key before searching. */
const SEARCH_DELAY_MS = 350;

export function SearchBox({
  value,
  onSearch,
  label,
  placeholder,
  maxLength,
  className = "",
}: {
  /** The search currently in the address. */
  value: string;
  onSearch: (text: string) => void;
  /** Read by screen readers (the field has no visible label, like the prototype). */
  label: string;
  placeholder: string;
  /** Longest text accepted (each feature's `SEARCH_MAX`). */
  maxLength: number;
  /** Layout classes for the wrapper (margin, width, `lg:hidden`). */
  className?: string;
}) {
  const [text, setText] = useState(value);
  // What this box last sent, and the address value seen last time (to spot outside changes).
  const [sent, setSent] = useState(value);
  const [seen, setSeen] = useState(value);
  // The latest callback, read by the timer without restarting it.
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  // The address changed by something else: show that value (see the top comment).
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) {
      setSent(value);
      setText(value);
    }
  }

  // After a pause in typing, send the text when it differs from the address and from what
  // was already sent (so Enter followed by the timer never searches twice).
  useEffect(() => {
    const clean = text.trim();
    if (clean === value || clean === sent) return;
    const timer = setTimeout(() => {
      setSent(clean);
      onSearchRef.current(clean);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, value, sent]);

  /** Enter: search now instead of waiting for the pause. */
  function submitNow() {
    const clean = text.trim();
    if (clean === value || clean === sent) return;
    setSent(clean);
    onSearch(clean);
  }

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        submitNow();
      }}
      className={`relative ${className}`}
    >
      <Icon name="search" size={20} className="text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={maxLength}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="w-full h-11 pl-10 pr-3 rounded-lg border border-outline-variant bg-surface-card text-body-md placeholder:text-on-surface-variant outline-hidden focus:border-primary-container focus:ring-2 focus:ring-primary-container/20"
      />
    </form>
  );
}
