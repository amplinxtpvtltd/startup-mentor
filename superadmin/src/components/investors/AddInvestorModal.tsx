"use client";

/**
 * Add investor pop-up (Screen 23a; prototype `investor-connect.html` #dlg-add).
 * Centred window on website, bottom sheet on phones (shared `Modal`); the form starts empty each time.
 *
 * Fields: Name · Firm · Email (all required). Errors show once a field is touched, and for all fields
 * on submit. An email already on the list is refused here for speed; the server's unique rule decides.
 */
import { useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { addInvestorAction } from "@/app/(panel)/investor-connect/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { EMAIL_MAX, FIRM_MAX, NAME_MAX, checkAddInvestor, type AddInvestorField, type AddInvestorInput } from "./rules";

const FIELD_ORDER: AddInvestorField[] = ["name", "firm", "email"];
const EMPTY: AddInvestorInput = { name: "", firm: "", email: "" };

export function AddInvestorModal({
  open,
  onClose,
  onAdded,
  knownEmails,
}: {
  open: boolean;
  onClose: () => void;
  /** Called after the server added the investor. */
  onAdded: (name: string) => void;
  /** Emails already on the list (any case). */
  knownEmails: string[];
}) {
  return (
    <Modal open={open} onClose={onClose} title="Add investor">
      <AddInvestorForm onClose={onClose} onAdded={onAdded} knownEmails={knownEmails} />
    </Modal>
  );
}

function AddInvestorForm({ onClose, onAdded, knownEmails }: { onClose: () => void; onAdded: (name: string) => void; knownEmails: string[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const known = useMemo(() => new Set(knownEmails.map((e) => e.toLowerCase())), [knownEmails]);
  const [values, setValues] = useState<AddInvestorInput>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<AddInvestorField, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<Partial<Record<AddInvestorField, string>>>({});
  const [showAll, setShowAll] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Browser messages for touched fields (or all after a submit); a server message wins for its field.
  const found = checkAddInvestor(values, known);
  const errorOf = (key: AddInvestorField) => serverErrors[key] ?? ((showAll || touched[key]) && found[key] ? found[key] : undefined);

  /** Updates one field, marks it touched and clears the server's old message for it. */
  function update(key: AddInvestorField, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setTouched((t) => ({ ...t, [key]: true }));
    setServerErrors((e) => ({ ...e, [key]: undefined }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setShowAll(true);
    setFormError(null);
    const firstWrong = FIELD_ORDER.find((key) => found[key]);
    if (firstWrong) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstWrong}"]`)?.focus();
      return;
    }
    startTransition(async () => {
      const result = await addInvestorAction(values);
      if (result.ok) {
        onAdded(result.data.name);
        return;
      }
      if (result.fieldErrors) setServerErrors(result.fieldErrors);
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
        label="Name"
        name="name"
        value={values.name}
        maxLength={NAME_MAX}
        autoComplete="off"
        onChange={(e) => update("name", e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, name: true }))}
        error={errorOf("name")}
      />
      <TextField
        label="Firm"
        name="firm"
        value={values.firm}
        maxLength={FIRM_MAX}
        autoComplete="off"
        onChange={(e) => update("firm", e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, firm: true }))}
        error={errorOf("firm")}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        inputMode="email"
        value={values.email}
        maxLength={EMAIL_MAX}
        autoComplete="off"
        onChange={(e) => update("email", e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
        error={errorOf("email")}
      />
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          Add investor
        </Button>
      </div>
    </form>
  );
}
