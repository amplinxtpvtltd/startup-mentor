"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { TextField } from "@/components/ui/TextField";
import { scheduleRoundAction } from "@/app/(panel)/applications/actions";
import { ROUND_NAME } from "@/lib/applications/display";
import { meetingLinkError, roundWhenError, toIstDateInput, toIstTimeInput } from "@/lib/applications/rules";
import { ROUND_DURATIONS, type RoundKind, type ScheduledRound } from "@/lib/applications/types";
import { currentTime } from "@/lib/datetime";
import { ModalFooter, SubmitButton } from "./formParts";
import { useServerAction } from "./useServerAction";

/** Which startup and round the pop-up is for (null = closed). */
export interface RoundTarget {
  applicationId: string;
  startupName: string;
  round: RoundKind;
  /** The booking to change; left out for a new one. */
  booked?: ScheduledRound;
}

/**
 * Pop-up 12a "Schedule Primary / Secondary round": Date · Time (IST) · Duration · Meeting link
 * (optional, https). A date and time in the past shows a red error and switches the button
 * off (PRD §8). A new booking starts empty; "Edit" on a booked round starts with its values
 * (new date, or the meeting link added later). The server action checks everything again
 * against the server clock.
 */
export function ScheduleRoundModal({ target, onClose, now }: { target: RoundTarget | null; onClose: () => void; now: number }) {
  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={target ? `${target.booked ? "Edit" : "Schedule"} ${ROUND_NAME[target.round]} round` : "Schedule round"}
      description={target?.startupName}
    >
      {target && <ScheduleForm target={target} onClose={onClose} now={now} />}
    </Modal>
  );
}

function ScheduleForm({ target, onClose, now }: { target: RoundTarget; onClose: () => void; now: number }) {
  const { booked } = target;
  const [date, setDate] = useState(() => (booked ? toIstDateInput(booked.startsAt) : ""));
  const [time, setTime] = useState(() => (booked ? toIstTimeInput(booked.startsAt) : ""));
  const [duration, setDuration] = useState<number>(booked?.durationMin ?? 60);
  const [link, setLink] = useState(booked?.meetingLink ?? "");
  // Errors are worked out in the change handlers (they need the current time, which is not read while drawing).
  const [whenError, setWhenError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const action = useServerAction();

  /** Live check once both date and time are filled: only "in the past" is shown while typing. */
  function checkWhen(nextDate: string, nextTime: string) {
    setWhenError(nextDate && nextTime ? roundWhenError(nextDate, nextTime, currentTime()) : null);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const when = roundWhenError(date, time, currentTime());
    const linkProblem = meetingLinkError(link.trim());
    setWhenError(when);
    setLinkError(linkProblem);
    if (when || linkProblem) return;
    action.run(
      () =>
        scheduleRoundAction({
          applicationId: target.applicationId,
          round: target.round,
          date,
          time,
          durationMin: duration,
          meetingLink: link.trim(),
        }),
      { success: `${ROUND_NAME[target.round]} round ${booked ? "updated" : "scheduled"}`, onSuccess: onClose },
    );
  }

  const shownWhenError = whenError ?? action.fieldErrors.when;
  const shownLinkError = linkError ?? action.fieldErrors.meetingLink;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {action.error && !action.fieldErrors.when && !action.fieldErrors.meetingLink && <Alert className="mb-0">{action.error}</Alert>}
      <TextField
        label="Date"
        type="date"
        min={toIstDateInput(now)}
        value={date}
        onChange={(e) => {
          setDate(e.target.value);
          checkWhen(e.target.value, time);
        }}
      />
      <TextField
        label="Time (IST)"
        type="time"
        value={time}
        onChange={(e) => {
          setTime(e.target.value);
          checkWhen(date, e.target.value);
        }}
        error={shownWhenError ?? undefined}
      />
      <Select
        label="Duration"
        value={String(duration)}
        onChange={(e) => setDuration(Number(e.target.value))}
        options={ROUND_DURATIONS.map((d) => ({ value: String(d), label: `${d} minutes` }))}
      />
      <TextField
        label="Meeting link (optional)"
        type="url"
        inputMode="url"
        maxLength={500}
        value={link}
        onChange={(e) => {
          setLink(e.target.value);
          setLinkError(meetingLinkError(e.target.value.trim()));
        }}
        hint="Optional. You can add the link later or send it outside the portal."
        error={shownLinkError ?? undefined}
      />
      <p className="text-body-sm text-on-surface-variant">{target.startupName} sees the date and time at once, and the link from 15 minutes before the start.{booked ? " After a new date it is asked to confirm again." : ""}</p>
      <ModalFooter onCancel={onClose}>
        <SubmitButton loading={action.pending} disabled={!!whenError}>
          {booked ? "Save changes" : "Schedule round"}
        </SubmitButton>
      </ModalFooter>
    </form>
  );
}
