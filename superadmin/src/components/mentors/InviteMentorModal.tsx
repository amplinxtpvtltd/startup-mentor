"use client";

import { useState, useTransition } from "react";
import { inviteMentorAction } from "@/app/(panel)/mentors/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { checkInvite, LIMITS } from "@/lib/mentors/rules";

type Field = "name" | "email";

/**
 * Pop-up 16a / 16b "Invite mentor": Name + Email, empty at start (no demo values).
 *
 * Errors show once a field was touched; "Send invitation" stays off until both are valid
 * (prototype). The server checks again and answers "This email has already been invited."
 * when an active invitation exists (one per email, PRD §8). The invitation email and the
 * one-time link are made by the server.
 */
export function InviteMentorModal({ open, onClose, onSent }: { open: boolean; onClose: () => void; onSent: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Invite mentor" icon="forward_to_inbox">
      {/* Mounted only while open (Modal), so the form starts empty each time. */}
      <InviteForm onClose={onClose} onSent={onSent} />
    </Modal>
  );
}

function InviteForm({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const { showToast } = useToast();
  const [values, setValues] = useState<Record<Field, string>>({ name: "", email: "" });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<Partial<Record<Field, string>>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const local = checkInvite(values);
  const invalid = Object.keys(local).length > 0;

  /** Server answer first, else the browser rule once the field was touched. */
  const errorOf = (field: Field) => serverErrors[field] ?? (touched[field] ? local[field] : undefined);

  function update(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setTouched((current) => ({ ...current, [field]: true }));
    setServerErrors((current) => ({ ...current, [field]: undefined }));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched({ name: true, email: true });
    if (invalid) return;
    setMessage(null);
    startTransition(async () => {
      const result = await inviteMentorAction(values);
      if (result.ok) {
        showToast(`Invitation sent to ${values.email.trim()}.`);
        onSent();
        return;
      }
      setServerErrors(result.fieldErrors ?? {});
      if (!result.fieldErrors) setMessage(result.message);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {message && <Alert className="mb-0">{message}</Alert>}
      <TextField
        label="Name"
        value={values.name}
        maxLength={LIMITS.nameMax}
        autoComplete="off"
        onChange={(e) => update("name", e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, name: true }))}
        error={errorOf("name")}
      />
      <TextField
        label="Email"
        type="email"
        value={values.email}
        maxLength={LIMITS.emailMax}
        autoComplete="off"
        onChange={(e) => update("email", e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
        error={errorOf("email")}
      />
      <p className="text-body-sm text-on-surface-variant">An invitation email is sent. The link works once, for 7 days.</p>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} disabled={invalid || !!serverErrors.email || !!serverErrors.name}>
          Send invitation
        </Button>
      </div>
    </form>
  );
}
