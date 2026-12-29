"use client";

/**
 * Pop-up 8 "Accept and schedule" (SA-03; prototype `request-detail.html`, Screens 8, 8a, 8b).
 * Also used as "Set a new time" for reschedule requests.
 *
 * Fields: Date, Time (IST), Duration, Meeting link (optional).
 * Rules (PRD §3, §8), checked live here AND again in `acceptRequestAction`:
 *  - 8b: date and time must be in the future → red error, button disabled;
 *  - link optional; if given it must start with https:// → red error;
 *  - 8a: empty link → amber "Link missing" note. Warning only, saving is allowed.
 * No time is prefilled (production): the admin picks it. When a session is moved, its current meeting link is
 * filled in, so it is kept unless the admin changes it.
 */
import { useId, useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { acceptRequestAction } from "@/app/(panel)/requests/actions";
import { GENERIC_ERROR } from "@/lib/backend";
import { currentTime } from "@/lib/datetime";
import { DURATIONS, LINK_MAX, checkSchedule, istDateInput, type ScheduleErrors } from "./rules";

export interface ScheduleCopy {
  /** "Accept and schedule" or "Set a new time". */
  title: string;
  /** Who meets: "BuildTech Robotics with Anil Mehta". */
  subtitle: string;
  /** Submit button: "Accept and schedule" or "Accept and reschedule". */
  submitLabel: string;
  /** "BuildTech Robotics and Anil Mehta will be notified." */
  info: string;
  /** Toast after saving. */
  doneToast: string;
}

export function ScheduleModal({
  open,
  onClose,
  requestId,
  copy,
  defaultDuration,
  currentLink,
  now,
}: {
  open: boolean;
  onClose: () => void;
  requestId: string;
  copy: ScheduleCopy;
  defaultDuration: number;
  /** Link the session already has (reschedule), or null. */
  currentLink: string | null;
  /** Server time of the page render: used for the live "in the future" check and the date minimum. */
  now: number;
}) {
  return (
    <Modal open={open} onClose={onClose} title={copy.title} description={copy.subtitle}>
      {/* Mounted only while open, so the form starts empty every time. */}
      <ScheduleForm requestId={requestId} copy={copy} defaultDuration={defaultDuration} currentLink={currentLink} now={now} onClose={onClose} />
    </Modal>
  );
}

function ScheduleForm({
  requestId,
  copy,
  defaultDuration,
  currentLink,
  now,
  onClose,
}: {
  requestId: string;
  copy: ScheduleCopy;
  defaultDuration: number;
  currentLink: string | null;
  now: number;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState(defaultDuration);
  const [link, setLink] = useState(currentLink ?? "");
  // Errors the server sent back (shown until the field changes) and a general message.
  const [serverErrors, setServerErrors] = useState<ScheduleErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const whenErrorId = useId();

  // Live check against the page's "now". The time error shows only once both fields are
  // filled, so an empty form does not open with a red message.
  const live = checkSchedule({ date, time, duration, link }, now);
  const filled = date !== "" && time !== "";
  const whenError = (filled ? live.errors.when : undefined) ?? serverErrors.when;
  const linkError = live.errors.link ?? serverErrors.link;
  const canSubmit = filled && !live.errors.when && !live.errors.link && !live.errors.duration;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    // Check again with the real current time (the page may have been open a while).
    const checked = checkSchedule({ date, time, duration, link }, currentTime());
    if (!checked.value) {
      setServerErrors(checked.errors);
      return;
    }
    setFormError(null);
    startTransition(async () => {
      try {
        const result = await acceptRequestAction({ requestId, schedule: { date, time, duration, link } });
        if (result.ok) {
          showToast(copy.doneToast);
          onClose();
          return;
        }
        setServerErrors((result.fieldErrors ?? {}) as ScheduleErrors);
        setFormError(result.message);
      } catch {
        // Network failure while calling the server: nothing was saved.
        setFormError(GENERIC_ERROR);
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {formError && (
        <Alert tone="error" className="mb-0">
          {formError}
        </Alert>
      )}
      <TextField
        label="Date"
        type="date"
        required
        min={istDateInput(now)}
        value={date}
        onChange={(e) => {
          setDate(e.target.value);
          setServerErrors((s) => ({ ...s, when: undefined }));
        }}
        className="tabular-nums"
        aria-invalid={whenError ? true : undefined}
        aria-describedby={whenError ? whenErrorId : undefined}
      />
      <TextField
        label="Time (IST)"
        type="time"
        required
        value={time}
        onChange={(e) => {
          setTime(e.target.value);
          setServerErrors((s) => ({ ...s, when: undefined }));
        }}
        className="tabular-nums"
        aria-invalid={whenError ? true : undefined}
        aria-describedby={whenError ? whenErrorId : undefined}
      />
      {/* 8b: date and time must be in the future (PRD §8). */}
      {whenError && (
        <p id={whenErrorId} role="alert" className="-mt-2 flex items-center gap-1.5 text-body-sm text-status-error">
          <Icon name="error" size={18} />
          {whenError}
        </p>
      )}
      <Select
        label="Duration"
        options={DURATIONS.map((d) => ({ value: String(d), label: `${d} minutes` }))}
        value={String(duration)}
        onChange={(e) => setDuration(Number(e.target.value))}
        error={serverErrors.duration}
      />
      <TextField
        label="Meeting link (optional)"
        type="url"
        inputMode="url"
        maxLength={LINK_MAX}
        placeholder="https://"
        autoComplete="off"
        value={link}
        onChange={(e) => {
          setLink(e.target.value);
          setServerErrors((s) => ({ ...s, link: undefined }));
        }}
        error={linkError}
        // 8a: the amber note replaces the grey helper line while the link is empty.
        hint={link.trim() ? "Optional. You can add the link later or send it outside the portal." : undefined}
      />
      {/* 8a: empty link → amber warning only (decided 9 Dec 2026: never blocks saving). */}
      {!link.trim() && (
        <p className="rounded-lg bg-amber-bg text-amber-text p-3 flex items-start gap-2 text-body-sm">
          <Icon name="info" size={18} className="shrink-0" />
          Link missing. The session is saved without a link. Add it before the session starts.
        </p>
      )}
      <p className="text-body-sm text-on-surface-variant">{copy.info}</p>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" loading={isPending} disabled={!canSubmit}>
          {copy.submitLabel}
        </Button>
      </div>
    </form>
  );
}
