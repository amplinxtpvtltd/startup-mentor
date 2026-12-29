"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { addInvestorAction } from "@/app/(panel)/users/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { adminRoutes } from "@/lib/routes";
import { isValidEmail, isValidName } from "@/lib/validation";

/**
 * "Add user" pop-up (prototype users.html).
 * Step 1: who to add — Mentor (full-page wizard), Investor (small form here), Startup (startups join by
 * applying, so this opens Applications). Options the role may not use are left out.
 * Step 2 (Investor): Name, Firm, Email. Errors show once a field was touched; the server checks again
 * and also refuses an email that is already in Users.
 */
export function AddUserModal({
  open,
  onClose,
  onInvestorAdded,
  canAddInvestor,
  canOpenApplications,
}: {
  open: boolean;
  onClose: () => void;
  /** Called after the server saved the investor (the parent opens the Investors tab). */
  onInvestorAdded: () => void;
  canAddInvestor: boolean;
  canOpenApplications: boolean;
}) {
  const [step, setStep] = useState<"role" | "investor">("role");

  // Closing always returns to step 1 for the next time.
  function close() {
    setStep("role");
    onClose();
  }

  return (
    <Modal open={open} onClose={close} title={step === "investor" ? "Add investor" : "Add user"} icon={step === "investor" ? "handshake" : "person_add"}>
      {step === "role" ? (
        <div className="flex flex-col gap-3">
          <p className="text-body-md text-on-surface-variant">Who do you want to add?</p>
          <Choice icon="supervisor_account" title="Mentor" text="Fill the full profile and share sign-in details." href={adminRoutes.addMentor} />
          {canAddInvestor && <Choice icon="handshake" title="Investor" text="Name, firm and email." onClick={() => setStep("investor")} />}
          {canOpenApplications && (
            <Choice icon="rocket_launch" title="Startup" text="Startups join by applying. Open Applications." href={adminRoutes.applications()} />
          )}
        </div>
      ) : (
        <InvestorForm
          onBack={() => setStep("role")}
          onDone={() => {
            close();
            onInvestorAdded();
          }}
        />
      )}
    </Modal>
  );
}

/** One big option row: a link to another page, or a button that opens the next step. */
function Choice({ icon, title, text, href, onClick }: { icon: string; title: string; text: string; href?: string; onClick?: () => void }) {
  const cls = "flex items-center gap-3 p-4 rounded-lg border border-border-subtle hover:border-primary-container hover:bg-primary-soft text-left w-full";
  const body: ReactNode = (
    <>
      <Icon name={icon} className="text-primary-container" />
      <span className="flex-1">
        <span className="block text-label-md text-text-heading">{title}</span>
        <span className="block text-body-sm text-on-surface-variant">{text}</span>
      </span>
      <Icon name="chevron_right" className="text-text-caption" />
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

type InvestorField = "fullName" | "firm" | "email";

/** Browser rules (the server repeats them): all three required, firm at least 2 characters, valid email. */
function problems(values: Record<InvestorField, string>): Partial<Record<InvestorField, string>> {
  const p: Partial<Record<InvestorField, string>> = {};
  if (!isValidName(values.fullName)) p.fullName = "Enter a name.";
  if (values.firm.trim().length < 2) p.firm = "Enter the firm.";
  if (!isValidEmail(values.email)) p.email = "Enter a valid email address.";
  return p;
}

/** The small Add investor form (step 2). Starts empty: no demo values in production. */
function InvestorForm({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { showToast } = useToast();
  const [values, setValues] = useState<Record<InvestorField, string>>({ fullName: "", firm: "", email: "" });
  const [touched, setTouched] = useState<Partial<Record<InvestorField, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<Partial<Record<InvestorField, string>>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const local = problems(values);

  /** The message under a field: the server's answer first, else the browser rule once touched. */
  const errorOf = (field: InvestorField) => serverErrors[field] ?? (touched[field] ? local[field] : undefined);

  function update(field: InvestorField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setServerErrors((current) => ({ ...current, [field]: undefined }));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched({ fullName: true, firm: true, email: true });
    if (Object.keys(local).length) return;
    setMessage(null);
    startTransition(async () => {
      const result = await addInvestorAction(values);
      if (result.ok) {
        showToast(`${values.fullName.trim()} was added to the investors.`);
        onDone();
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
        value={values.fullName}
        maxLength={80}
        autoComplete="off"
        onChange={(e) => update("fullName", e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
        error={errorOf("fullName")}
      />
      <TextField
        label="Firm"
        value={values.firm}
        maxLength={80}
        autoComplete="off"
        onChange={(e) => update("firm", e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, firm: true }))}
        error={errorOf("firm")}
      />
      <TextField
        label="Email"
        type="email"
        value={values.email}
        maxLength={254}
        autoComplete="off"
        onChange={(e) => update("email", e.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
        error={errorOf("email")}
      />
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onBack} disabled={pending}>
          Back
        </Button>
        <Button type="submit" loading={pending}>
          Add investor
        </Button>
      </div>
    </form>
  );
}
