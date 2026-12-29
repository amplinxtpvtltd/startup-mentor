"use client";

/**
 * Pop-up 10a / 10b "Create cohort" / "Edit cohort" (prototype `cohorts.html`; PRD §6.2).
 * Website: centred window. Mobile: bottom sheet (shared `Modal`).
 *
 * Fields: Cohort name, Start date, End date, Seats, "Set as default cohort".
 * Rules (PRD §8), checked here on submit (then live while an error shows) AND again in
 * `saveCohortAction` / the database:
 *  - name required (max 60) and unique among the other cohorts (case-insensitive);
 *  - both dates required, end date after the start date;
 *  - seats a whole number of 1 or more;
 *  - a disabled cohort can't be the default: the box is off and locked while editing one.
 * No values are prefilled when creating (production).
 */
import { useId, useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { saveCohortAction } from "@/app/(panel)/cohorts/actions";
import { GENERIC_ERROR } from "@/lib/backend";
import type { Cohort } from "@/lib/cohorts";
import { NAME_MAX, SEATS_MAX, checkCohort, type CohortErrors, type CohortFormValues } from "./rules";

export function CohortFormModal({
  open,
  onClose,
  editing,
  otherNames,
}: {
  open: boolean;
  onClose: () => void;
  /** The cohort being edited, or null when creating. */
  editing: Cohort | null;
  /** Names of the other cohorts (fast unique-name feedback; the database decides). */
  otherNames: string[];
}) {
  return (
    <Modal open={open} onClose={onClose} title={editing ? "Edit cohort" : "Create cohort"}>
      {/* Mounted only while open, so the form starts fresh every time. */}
      <CohortForm editing={editing} otherNames={otherNames} onClose={onClose} />
    </Modal>
  );
}

function CohortForm({ editing, otherNames, onClose }: { editing: Cohort | null; otherNames: string[]; onClose: () => void }) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState<CohortFormValues>({
    name: editing?.name ?? "",
    startDate: editing?.startDate ?? "",
    endDate: editing?.endDate ?? "",
    seats: editing ? String(editing.seats) : "",
  });
  const [isDefault, setIsDefault] = useState(editing?.isDefault ?? false);
  // Errors show after the first submit; then they update while the person types.
  const [errors, setErrors] = useState<CohortErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const lockedDefault = editing?.status === "disabled";
  const datesErrorId = useId();

  /** Updates one field; re-checks live once the form was submitted with errors. */
  function update(field: keyof CohortFormValues, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    if (submitted) setErrors(checkCohort(next, otherNames));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const found = checkCohort(values, otherNames);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setFormError(null);
    startTransition(async () => {
      try {
        const result = await saveCohortAction({
          id: editing?.id ?? null,
          ...values,
          isDefault: lockedDefault ? false : isDefault,
        });
        if (result.ok) {
          showToast(editing ? "Changes saved" : "Cohort created");
          onClose();
          return;
        }
        setErrors((result.fieldErrors ?? {}) as CohortErrors);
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
        label="Cohort name"
        maxLength={NAME_MAX}
        placeholder="e.g. Cohort 5"
        autoComplete="off"
        value={values.name}
        onChange={(e) => update("name", e.target.value)}
        error={errors.name}
      />
      {/* Website: start and end side by side. Mobile: stacked. One error line for both. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextField
          label="Start date"
          type="date"
          value={values.startDate}
          onChange={(e) => update("startDate", e.target.value)}
          className="tabular-nums"
          aria-invalid={errors.dates ? true : undefined}
          aria-describedby={errors.dates ? datesErrorId : undefined}
        />
        <TextField
          label="End date"
          type="date"
          min={values.startDate || undefined}
          value={values.endDate}
          onChange={(e) => update("endDate", e.target.value)}
          className="tabular-nums"
          aria-invalid={errors.dates ? true : undefined}
          aria-describedby={errors.dates ? datesErrorId : undefined}
        />
      </div>
      {errors.dates && (
        <p id={datesErrorId} role="alert" className="-mt-2 text-body-sm text-status-error">
          {errors.dates}
        </p>
      )}
      <TextField
        label="Seats"
        type="number"
        inputMode="numeric"
        min={1}
        max={SEATS_MAX}
        step={1}
        value={values.seats}
        onChange={(e) => update("seats", e.target.value)}
        className="tabular-nums"
        error={errors.seats}
      />
      <div>
        <label className={`flex items-center gap-2 min-h-11 text-body-md ${lockedDefault ? "text-text-caption cursor-not-allowed" : "text-on-surface cursor-pointer"}`}>
          <input
            type="checkbox"
            checked={lockedDefault ? false : isDefault}
            disabled={lockedDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="w-4 h-4 rounded border-outline accent-primary-container"
          />
          Set as default cohort
        </label>
        {lockedDefault && <p className="text-body-sm text-text-caption">A disabled cohort can&apos;t be the default. Enable it first.</p>}
      </div>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" loading={isPending}>
          {editing ? "Save changes" : "Create cohort"}
        </Button>
      </div>
    </form>
  );
}
