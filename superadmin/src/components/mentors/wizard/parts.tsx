"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * Small pieces used by the Add mentor wizard steps (prototype add-mentor.html styles).
 */

/** Red star after a required field's label (hidden from screen readers; the error says it). */
export function Req() {
  return (
    <span className="text-status-error" aria-hidden="true">
      {" "}
      *
    </span>
  );
}

/** White card that holds one step, with the step heading. */
export function StepCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 lg:p-6 flex flex-col gap-4 animate-up">
      <h2 className="text-title text-text-heading">{title}</h2>
      {children}
    </section>
  );
}

/** A pressable chip (domains, stages). Pressed = navy with a tick; `aria-pressed` tells screen readers. */
export function Chip({ label, pressed, onToggle }: { label: string; pressed: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onToggle}
      className={`min-h-11 px-3.5 rounded-full border text-label-md inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
        pressed ? "bg-primary-container border-primary-container text-on-primary" : "bg-surface-card border-outline-variant text-on-surface hover:border-primary-container"
      }`}
    >
      {pressed && <Icon name="check" size={16} />}
      {label}
    </button>
  );
}

/** A removable tag (skill, own domain): text + ✕ button. */
export function Tag({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 h-9 pl-3 pr-1 rounded-full bg-primary-soft text-primary-container text-label-md">
      <span>{label}</span>
      <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container-low">
        <Icon name="close" size={16} />
      </button>
    </span>
  );
}

/** Text box + "Add" button; Enter (and comma for skills) also adds. Used for skills and own domains. */
export function AddInput({
  id,
  value,
  onChange,
  onAdd,
  maxLength,
  commaAdds = false,
  describedBy,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  maxLength: number;
  commaAdds?: boolean;
  describedBy?: string;
  invalid?: boolean;
}) {
  return (
    <div className="flex gap-2">
      <input
        id={id}
        type="text"
        className="field"
        autoComplete="off"
        maxLength={maxLength}
        value={value}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || (commaAdds && e.key === ",")) {
            e.preventDefault();
            onAdd();
          }
        }}
      />
      <button
        type="button"
        onClick={onAdd}
        className="h-12 px-5 rounded-lg border border-primary-container text-primary-container bg-surface-card hover:bg-primary-soft text-label-md shrink-0"
      >
        Add
      </button>
    </div>
  );
}

/** Error line under a group (chips, tags, uploads). */
export function GroupError({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="text-body-sm text-status-error">
      {text}
    </p>
  );
}

/** "1.2 MB" */
export function fileSize(bytes: number): string {
  return `${(bytes / 1048576).toFixed(1)} MB`;
}
