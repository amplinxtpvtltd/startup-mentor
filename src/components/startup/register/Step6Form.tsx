"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";
import { saveRegistrationDraft, type FounderDraft, type Step2Draft, type Step6Draft } from "@/lib/startup/registration";
import { readStored } from "@/lib/storage";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: prefilled values and the browser-kept drafts.
import { DEMO_STEP2, DEMO_STEP6, draftKey } from "@/demo/startup/registrationDemo";
import { WizardFrame } from "./WizardFrame";

const saveStep6 = (data: Step6Draft) => saveRegistrationDraft(6, data);
const TITLE = "Contact & consent";
const SUBTITLE = "Who we should contact about your application.";

/** A phone is usable when it has exactly 10 digits (+91 is fixed). */
const hasPhone = (founder: FounderDraft | undefined) => !!founder && founder.phone.replace(/\D/g, "").length === 10;

/** Step 6 of the registration wizard: Contact & consent (Startup PRD S-07). */
export function Step6Form({ serverFounders, serverDraft }: { serverFounders: FounderDraft[] | null; serverDraft: Step6Draft | null }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <WizardFrame step={6} title={TITLE} subtitle={SUBTITLE} saving={false} spaced>
        <div className="h-96" aria-hidden="true" />
      </WizardFrame>
    );
  }
  return <Step6Editor serverFounders={serverFounders} serverDraft={serverDraft} />;
}

/** One consent tick box with its title, Required / Optional tag and explanation. */
function ConsentBox({
  name,
  checked,
  required,
  title,
  text,
  invalid,
  onChange,
}: {
  name: string;
  checked: boolean;
  required?: boolean;
  title: string;
  text: string;
  invalid?: boolean;
  onChange: (checked: boolean) => void;
}): ReactNode {
  return (
    <label
      aria-invalid={invalid ? true : undefined}
      className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${invalid ? "border-status-error bg-error-container/20" : "border-border-subtle"}`}
    >
      <input type="checkbox" name={name} required={required} checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 w-5 h-5 rounded cursor-pointer accent-primary-container shrink-0" />
      <span className="min-w-0">
        <span className="flex items-center gap-2 flex-wrap text-label-md text-text-heading">
          {title}
          <span className={`text-label-sm uppercase tracking-wider px-1.5 py-0.5 rounded ${required ? "bg-error-container/60 text-status-error" : "bg-surface-container-low text-text-caption"}`}>{required ? "Required" : "Optional"}</span>
        </span>
        <span className="block text-body-sm text-text-caption mt-1">{text}</span>
      </span>
    </label>
  );
}

function Step6Editor({ serverFounders, serverDraft }: { serverFounders: FounderDraft[] | null; serverDraft: Step6Draft | null }) {
  const router = useRouter();
  // The founders typed in step 2 (only those with a name); the demo list when none were saved yet.
  const [founders] = useState<FounderDraft[]>(() => {
    const saved = readStored<Step2Draft | null>(draftKey(2), null)?.founders ?? serverFounders ?? DEMO_STEP2.founders;
    const named = saved.filter((f) => f.name.trim());
    return named.length ? named : DEMO_STEP2.founders;
  });
  const [form, setForm] = useState<Step6Draft>(() => {
    const saved = readStored<Step6Draft | null>(draftKey(6), null) ?? serverDraft ?? DEMO_STEP6;
    return { ...saved, contactPerson: founders[Number(saved.contactPerson)] ? saved.contactPerson : "0" };
  });
  const [errors, setErrors] = useState({ person: false, phone: false, consent: false });
  const { saving, failed } = useAutosave(saveStep6, form);
  const select = useRef<HTMLSelectElement>(null);
  const shareBox = useRef<HTMLInputElement>(null);

  const chosen = form.contactPerson === "" ? undefined : founders[Number(form.contactPerson)];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The chosen contact must have a mobile number so AmpliNxt can call them.
    const found = { person: !form.contactPerson, phone: !!chosen && !hasPhone(chosen), consent: !form.consentShare };
    setErrors(found);
    if (!found.person && !found.phone && !found.consent) {
      router.push(startupRoutes.registerStep(7));
      return;
    }
    requestAnimationFrame(() => {
      const target = found.person || found.phone ? select.current : shareBox.current;
      target?.focus();
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <WizardFrame step={6} title={TITLE} subtitle={SUBTITLE} saving={saving} failed={failed} spaced>
      <form id="step-form" onSubmit={handleSubmit} noValidate className="space-y-8">
        {/* Primary contact: chosen from the founders of step 2 */}
        <div className="max-w-md">
          <label htmlFor="contact-person" className="block text-label-md text-on-surface mb-1.5">
            Primary contact person <span className="text-status-error" aria-hidden="true">*</span>
          </label>
          <select
            ref={select}
            id="contact-person"
            name="contactPerson"
            className="field cursor-pointer"
            required
            aria-describedby="contact-person-hint"
            aria-invalid={errors.person || errors.phone ? true : undefined}
            value={form.contactPerson}
            onChange={(e) => {
              setForm({ ...form, contactPerson: e.target.value });
              setErrors({ ...errors, person: false, phone: false });
            }}
          >
            <option value="">Select a founder</option>
            {founders.map((f, i) => (
              <option key={`${f.name}-${i}`} value={String(i)}>
                {f.name + (f.role ? ` — ${f.role}` : "")}
              </option>
            ))}
          </select>
          <p id="contact-person-hint" className="text-body-sm text-text-caption mt-1.5">
            Founders come from Step 2.{" "}
            <Link href={startupRoutes.registerStep(2)} className="text-primary-container hover:underline">
              Edit founders
            </Link>
          </p>
          {errors.person && <p className="text-body-sm text-status-error mt-1.5">Select a primary contact.</p>}

          {/* The email and mobile AmpliNxt will use for the chosen founder */}
          {chosen && (
            <div className="mt-3 p-3 rounded-lg bg-surface-container-low space-y-1.5" aria-live="polite">
              <p className="text-label-sm uppercase text-text-caption">AmpliNxt will contact</p>
              <p className="flex items-center gap-2 text-body-md text-on-surface min-w-0">
                <Icon name="mail" size={18} className="text-text-caption" />
                <span className="truncate">{chosen.email || "No email added"}</span>
              </p>
              <p className="flex items-center gap-2 text-body-md text-on-surface">
                <Icon name="call" size={18} className="text-text-caption" />
                <span>{hasPhone(chosen) ? `+91 ${chosen.phone}` : "No mobile number added"}</span>
              </p>
            </div>
          )}
          {errors.phone && (
            <p className="text-body-sm text-status-error mt-1.5">
              This founder has no mobile number.{" "}
              <Link href={startupRoutes.registerStep(2)} className="underline">
                Add it in Step 2
              </Link>
              .
            </p>
          )}
        </div>

        {/* Consent */}
        <div>
          <h2 className="text-title text-text-heading mb-3">Consent</h2>
          <div className="space-y-3">
            <label
              aria-invalid={errors.consent ? true : undefined}
              className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${errors.consent ? "border-status-error bg-error-container/20" : "border-border-subtle"}`}
            >
              <input
                ref={shareBox}
                type="checkbox"
                name="consentShare"
                required
                checked={form.consentShare}
                onChange={(e) => {
                  setForm({ ...form, consentShare: e.target.checked });
                  setErrors({ ...errors, consent: false });
                }}
                className="mt-0.5 w-5 h-5 rounded cursor-pointer accent-primary-container shrink-0"
              />
              <span className="min-w-0">
                <span className="flex items-center gap-2 flex-wrap text-label-md text-text-heading">
                  Share my startup profile with mentors
                  <span className="text-label-sm uppercase tracking-wider px-1.5 py-0.5 rounded bg-error-container/60 text-status-error">Required</span>
                </span>
                <span className="block text-body-sm text-text-caption mt-1">I agree that AmpliNxt can share my startup profile with mentors in the AECO Collective program.</span>
              </span>
            </label>
            {errors.consent && <p className="text-body-sm text-status-error -mt-1">This consent is required to apply.</p>}

            <ConsentBox name="consentInvestors" checked={form.consentInvestors} title="Share my startup profile with investors" text="I agree that AmpliNxt can share my startup profile with investors in the AECO Collective program." onChange={(v) => setForm({ ...form, consentInvestors: v })} />
            <ConsentBox name="consentComms" checked={form.consentComms} title="Program updates and event invitations" text="Send me news about the program and invitations to events." onChange={(v) => setForm({ ...form, consentComms: v })} />
            <ConsentBox name="consentNewsletter" checked={form.consentNewsletter} title="Newsletter subscription" text="Send me the AECO Collective newsletter by email." onChange={(v) => setForm({ ...form, consentNewsletter: v })} />
          </div>
          <p className="flex items-center gap-1.5 text-body-sm text-text-caption mt-3">
            <Icon name="info" size={16} />
            You can change these later from your Profile.
          </p>
        </div>
      </form>
    </WizardFrame>
  );
}
