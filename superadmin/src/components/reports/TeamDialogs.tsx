"use client";

/**
 * Pop-ups of the Team and roles tab (prototype `reports-settings.html`, pop-ups 27a / 27b / 27c):
 *  - InviteModal     "Add team member": Name · Email · Role → "Send invitation" (member becomes Invited).
 *  - RoleModal       "Change role": three role cards; "Save role" is enabled once a different role is picked.
 *  - DeactivateModal "Deactivate <name>?": they can no longer log in; can be activated again later.
 * Each form is checked here for feedback and again in the server action. Each pop-up's content
 * is mounted only while open, so it starts fresh every time.
 */
import { useState, useTransition, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { changeTeamRoleAction, inviteTeamMemberAction, setTeamMemberActiveAction } from "@/app/(panel)/reports-settings/team-actions";
import { ROLE_LABEL, type AdminRole } from "@/lib/auth/rbac";
import type { TeamMember } from "@/lib/reports/team";
import { isValidEmail, isValidName } from "@/lib/validation";
import { EMAIL_MAX, NAME_MAX, ROLE_CHOICES } from "./reportRules";

/** Cancel + main button row used by every pop-up here. */
function Actions({ onCancel, pending, submitLabel, danger = false, onSubmit }: { onCancel: () => void; pending: boolean; submitLabel: string; danger?: boolean; onSubmit?: () => void }) {
  return (
    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-2">
      <Button variant="secondary" onClick={onCancel} disabled={pending}>
        Cancel
      </Button>
      <Button type={onSubmit ? "button" : "submit"} onClick={onSubmit} loading={pending} className={danger ? "bg-status-error! hover:opacity-90" : ""}>
        {submitLabel}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------- 27a Add team member

export function InviteModal({ open, members, onClose }: { open: boolean; members: TeamMember[]; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Add team member" icon="person_add">
      <InviteForm members={members} onClose={onClose} />
    </Modal>
  );
}

function InviteForm({ members, onClose }: { members: TeamMember[]; onClose: () => void }) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole>("reviewer");
  const [touched, setTouched] = useState<{ fullName?: boolean; email?: boolean }>({});
  const [showAll, setShowAll] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  // Browser checks (feedback only): name 2–80, valid email, not already in the team.
  const normalised = email.trim().toLowerCase();
  const nameProblem = isValidName(fullName) ? null : "Enter a name (2 to 80 characters).";
  const emailProblem = !isValidEmail(normalised)
    ? "Enter a valid email address."
    : members.some((m) => m.email.toLowerCase() === normalised)
      ? "This email is already in the team."
      : null;
  const nameError = ((showAll || touched.fullName) && nameProblem) || serverErrors.fullName || undefined;
  const emailError = ((showAll || touched.email) && emailProblem) || serverErrors.email || undefined;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowAll(true);
    setMessage(null);
    if (nameProblem || emailProblem) return;
    startTransition(async () => {
      const result = await inviteTeamMemberAction({ fullName: fullName.trim(), email: normalised, role });
      if (result.ok) {
        showToast(`Invitation sent to ${normalised}.`);
        onClose();
      } else {
        setServerErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) setMessage(result.message);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {message && (
        <Alert tone="error" className="mb-0">
          {message}
        </Alert>
      )}
      <TextField
        label="Name"
        value={fullName}
        maxLength={NAME_MAX}
        autoComplete="off"
        error={nameError}
        onChange={(e) => {
          setFullName(e.target.value);
          setTouched((t) => ({ ...t, fullName: true }));
          setServerErrors((s) => ({ ...s, fullName: "" }));
        }}
      />
      <TextField
        label="Email"
        type="email"
        value={email}
        maxLength={EMAIL_MAX}
        autoComplete="off"
        error={emailError}
        onChange={(e) => {
          setEmail(e.target.value);
          setTouched((t) => ({ ...t, email: true }));
          setServerErrors((s) => ({ ...s, email: "" }));
        }}
      />
      <Select
        label="Role"
        options={ROLE_CHOICES}
        value={role}
        error={serverErrors.role || undefined}
        onChange={(e) => setRole(e.target.value as AdminRole)}
      />
      <p className="text-body-sm text-on-surface-variant">
        An invitation email is sent. The link is valid for 48 hours. The new member sets a password, then logs in with email, password and a code.
      </p>
      <Actions onCancel={onClose} pending={pending} submitLabel="Send invitation" />
    </form>
  );
}

// ---------------------------------------------------------------- 27b Change role

export function RoleModal({ member, onClose }: { member: TeamMember | null; onClose: () => void }) {
  return (
    <Modal open={member !== null} onClose={onClose} title="Change role" description={member?.fullName} icon="manage_accounts">
      {member && <RoleForm member={member} onClose={onClose} />}
    </Modal>
  );
}

function RoleForm({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [role, setRole] = useState<AdminRole>(member.role);
  const [message, setMessage] = useState<string | null>(null);
  const changed = role !== member.role;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changed) return;
    setMessage(null);
    startTransition(async () => {
      const result = await changeTeamRoleAction(member.id, role);
      if (result.ok) {
        showToast(`${member.fullName} is now ${ROLE_LABEL[role]}.`);
        onClose();
      } else {
        setMessage(result.message);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {message && (
        <Alert tone="error" className="mb-0">
          {message}
        </Alert>
      )}
      {/* Three role cards (radio buttons); the picked card is highlighted. */}
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Select role</legend>
        {ROLE_CHOICES.map((choice) => {
          const picked = choice.value === role;
          return (
            <label
              key={choice.value}
              className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer ${
                picked ? "border-primary-container bg-primary-soft" : "border-outline-variant hover:bg-surface-container-low"
              }`}
            >
              <input type="radio" name="role" value={choice.value} checked={picked} onChange={() => setRole(choice.value)} className="mt-0.5 w-4 h-4 accent-primary-container" />
              <span className="flex flex-col gap-0.5">
                <span className="text-label-md text-text-heading">{choice.label}</span>
                <span className="text-body-sm text-on-surface-variant">{choice.description}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} disabled={!changed}>
          Save role
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- 27c Deactivate

export function DeactivateModal({ member, onClose }: { member: TeamMember | null; onClose: () => void }) {
  return (
    <Modal open={member !== null} onClose={onClose} title={member ? `Deactivate ${member.fullName}?` : "Deactivate"} icon="person_off" size="sm">
      {member && <DeactivateBody member={member} onClose={onClose} />}
    </Modal>
  );
}

function DeactivateBody({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function confirm() {
    setMessage(null);
    startTransition(async () => {
      const result = await setTeamMemberActiveAction(member.id, false);
      if (result.ok) {
        showToast(`${member.fullName} is deactivated and can no longer log in.`);
        onClose();
      } else {
        setMessage(result.message);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body-md text-on-surface-variant">{member.fullName} can no longer log in. You can activate the account again later.</p>
      {message && (
        <Alert tone="error" className="mb-0">
          {message}
        </Alert>
      )}
      <Actions onCancel={onClose} pending={pending} submitLabel="Deactivate" danger onSubmit={confirm} />
    </div>
  );
}
