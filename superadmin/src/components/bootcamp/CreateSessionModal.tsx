"use client";

/**
 * Create session pop-up (Screen 19a; prototype `boot-camp.html` #dlg).
 * Centred window on website, bottom sheet on phones (shared `Modal`).
 *
 * Fields: Topic · Speaker and role (optional) · Date · Time (IST) · Duration · Seats · Meeting link (optional) ·
 * "Publish to onboarded startups". Speaker and Seats are not in the prototype: startups see both on their
 * Boot Camp page (Startup PRD S-12) and the database needs a number of seats.
 * The form starts empty every time (the Modal mounts its content only while open).
 * Errors show once a field has been touched, and for every field on submit (same as the prototype).
 * The server action repeats every check; its field messages are shown under the same fields.
 */
import { useRef, useState, useTransition, type FormEvent } from "react";
import { createBootcampSessionAction } from "@/app/(panel)/boot-camp/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { TextField } from "@/components/ui/TextField";
import { currentTime } from "@/lib/datetime";
import { DURATIONS, LINK_MAX, SPEAKER_MAX, TOPIC_MAX, checkCreateSession, type CreateSessionField, type CreateSessionInput } from "./rules";

/** Order used to focus the first wrong field on submit. */
const FIELD_ORDER: CreateSessionField[] = ["topic", "speaker", "speakerRole", "date", "time", "duration", "seats", "link"];
const DURATION_OPTIONS = DURATIONS.map((d) => ({ value: String(d), label: `${d} minutes` }));

const EMPTY: CreateSessionInput = { topic: "", speaker: "", speakerRole: "", date: "", time: "", duration: 60, seats: "", link: "", publish: true };

export function CreateSessionModal({
  open,
  onClose,
  onCreated,
  today,
}: {
  open: boolean;
  onClose: () => void;
  /** Called after the server saved the session (published = startups were notified). */
  onCreated: (published: boolean) => void;
  /** Today's IST date "YYYY-MM-DD" from the server, used as the date field's minimum. */
  today: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Create session" size="md">
      <CreateSessionForm onClose={onClose} onCreated={onCreated} today={today} />
    </Modal>
  );
}

function CreateSessionForm({ onClose, onCreated, today }: { onClose: () => void; onCreated: (published: boolean) => void; today: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<CreateSessionInput>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<CreateSessionField, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<CreateSessionField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  /** Re-checks with the current time and keeps only the messages of touched fields (or all). */
  function recheck(next: CreateSessionInput, nextTouched: typeof touched, all = false) {
    const found = checkCreateSession(next, currentTime());
    const shown: typeof errors = {};
    for (const key of FIELD_ORDER) if ((all || nextTouched[key]) && found[key]) shown[key] = found[key];
    setErrors(shown);
    return found;
  }

  /** Updates one field; marks it touched and refreshes its message. */
  function update<K extends keyof CreateSessionInput>(key: K, value: CreateSessionInput[K]) {
    const next = { ...values, [key]: value };
    const nextTouched = key === "publish" ? touched : { ...touched, [key]: true };
    setValues(next);
    setTouched(nextTouched);
    recheck(next, nextTouched);
  }

  /** Marks a field touched when the person leaves it. */
  function blur(key: CreateSessionField) {
    const nextTouched = { ...touched, [key]: true };
    setTouched(nextTouched);
    recheck(values, nextTouched);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const found = recheck(values, touched, true);
    const firstWrong = FIELD_ORDER.find((key) => found[key]);
    if (firstWrong) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstWrong}"]`)?.focus();
      return;
    }
    startTransition(async () => {
      const result = await createBootcampSessionAction(values);
      if (result.ok) {
        onCreated(result.data.published);
        return;
      }
      // Server said no: show its field messages and the overall message.
      if (result.fieldErrors) setErrors(result.fieldErrors);
      setFormError(result.message);
    });
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4">
      {formError && (
        <Alert tone="error" className="mb-0">
          {formError}
        </Alert>
      )}
      <TextField
        label="Topic"
        name="topic"
        value={values.topic}
        maxLength={TOPIC_MAX}
        autoComplete="off"
        onChange={(e) => update("topic", e.target.value)}
        onBlur={() => blur("topic")}
        error={errors.topic}
      />
      <TextField
        label="Speaker (optional)"
        name="speaker"
        value={values.speaker}
        maxLength={SPEAKER_MAX}
        autoComplete="off"
        hint="Empty shows “Speaker to be announced” to startups."
        onChange={(e) => update("speaker", e.target.value)}
        onBlur={() => blur("speaker")}
        error={errors.speaker}
      />
      <TextField
        label="Speaker's role (optional)"
        name="speakerRole"
        value={values.speakerRole}
        maxLength={SPEAKER_MAX}
        autoComplete="off"
        onChange={(e) => update("speakerRole", e.target.value)}
        onBlur={() => blur("speakerRole")}
        error={errors.speakerRole}
      />
      <TextField
        label="Date"
        name="date"
        type="date"
        min={today}
        value={values.date}
        className="tabular-nums"
        onChange={(e) => update("date", e.target.value)}
        onBlur={() => blur("date")}
        error={errors.date}
      />
      <TextField
        label="Time (IST)"
        name="time"
        type="time"
        value={values.time}
        className="tabular-nums"
        onChange={(e) => update("time", e.target.value)}
        onBlur={() => blur("time")}
        error={errors.time}
      />
      <Select
        label="Duration"
        name="duration"
        options={DURATION_OPTIONS}
        value={String(values.duration)}
        onChange={(e) => update("duration", Number(e.target.value))}
        error={errors.duration}
      />
      <TextField
        label="Seats"
        name="seats"
        inputMode="numeric"
        value={values.seats}
        maxLength={4}
        autoComplete="off"
        className="tabular-nums"
        hint="Startups can join the waitlist when all seats are taken."
        onChange={(e) => update("seats", e.target.value)}
        onBlur={() => blur("seats")}
        error={errors.seats}
      />
      <TextField
        label="Meeting link (optional)"
        name="link"
        type="url"
        inputMode="url"
        value={values.link}
        maxLength={LINK_MAX}
        autoComplete="off"
        placeholder="https://"
        hint="Optional. It cannot be added later: without it, send the link outside the portal."
        onChange={(e) => update("link", e.target.value)}
        onBlur={() => blur("link")}
        error={errors.link}
      />
      <label className="flex items-center gap-3 min-h-11 cursor-pointer select-none">
        <input
          type="checkbox"
          name="publish"
          checked={values.publish}
          onChange={(e) => update("publish", e.target.checked)}
          className="w-5 h-5 rounded border-outline accent-primary-container"
        />
        <span className="text-body-md text-on-surface">Publish to onboarded startups</span>
      </label>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          Create session
        </Button>
      </div>
    </form>
  );
}
