"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import {
  BIO_MAX,
  BIO_MIN,
  cancelPendingChange,
  DAYS,
  DOMAINS,
  EXPERIENCE,
  FIELD_ORDER,
  type FieldKey,
  MODELS,
  modelOf,
  NOTE_MAX,
  PENDING_NAMES,
  type MentorProfile,
  type PendingChanges,
  type ProfileDraft,
  saveMentorProfile,
  SKILL_MAX,
  SKILL_MIN,
  STAGES,
  STATES,
  validateProfile,
} from "@/lib/mentor/profile";

/** Everything typed in the form (numbers stay as text until they are checked). */
interface Values {
  fullName: string;
  city: string;
  state: string;
  linkedin: string;
  organisation: string;
  designation: string;
  experience: string;
  bio: string;
  domains: string[];
  skills: string[];
  stages: string[];
  model: string;
  note: string;
  hours: string;
  startups: string;
  days: string[];
  from: string;
  to: string;
}

/** The form's starting values. Approval fields show the requested value while a request is waiting, so the mentor sees what they asked for. */
function valuesFrom(profile: MentorProfile, pending: PendingChanges): Values {
  return {
    fullName: profile.fullName,
    city: profile.city,
    state: profile.state,
    linkedin: profile.linkedin,
    organisation: pending.organisation ? pending.organisation.to : profile.organisation,
    designation: profile.designation,
    experience: profile.experience,
    bio: profile.bio,
    domains: profile.domains,
    skills: profile.skills,
    stages: profile.stages,
    model: pending.model ? pending.model.to : profile.model,
    note: pending.model ? pending.model.toNote : (profile.note ?? ""),
    hours: profile.hours === null ? "" : String(profile.hours),
    startups: String(profile.startups),
    days: profile.days,
    from: profile.from,
    to: profile.to,
  };
}

const toNumber = (text: string) => (text.trim() === "" ? null : Number(text));

/** What would be saved: trimmed text and real numbers. The Save button turns on when this differs from the loaded values. */
function draftFrom(v: Values): ProfileDraft {
  return {
    fullName: v.fullName.trim(),
    city: v.city.trim(),
    state: v.state,
    linkedin: v.linkedin.trim(),
    designation: v.designation.trim(),
    organisation: v.organisation.trim(),
    experience: v.experience,
    bio: v.bio.trim(),
    domains: v.domains,
    skills: v.skills,
    stages: v.stages,
    model: v.model,
    note: modelOf(v.model).note ? v.note.trim() : "",
    hours: toNumber(v.hours),
    startups: toNumber(v.startups),
    days: v.days,
    from: v.from,
    to: v.to,
  };
}

/** The element each error focuses. */
const FOCUS_ID: Record<FieldKey, string> = {
  name: "f-name",
  city: "f-city",
  state: "f-state",
  linkedin: "f-linkedin",
  org: "f-org",
  designation: "f-designation",
  experience: "f-experience",
  bio: "f-bio",
  domains: "g-domains",
  skills: "skill-input",
  note: "f-note",
  hours: "f-hours",
  startups: "f-startups",
  days: "g-days",
  time: "f-to",
};

type Errors = Partial<Record<FieldKey, string>>;

/** A tick box or radio that looks like a chip (the real input is hidden but stays reachable by keyboard). */
function Chip({ type, name, value, label, icon, checked, narrow, onChange }: { type: "checkbox" | "radio"; name: string; value: string; label: string; icon?: string; checked: boolean; narrow?: boolean; onChange: () => void }) {
  return (
    <label
      className={`cursor-pointer select-none h-10 ${narrow ? "px-3" : "px-3.5"} rounded-full text-label-md inline-flex items-center gap-1.5 transition-colors bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high has-checked:bg-primary-container has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-container`}
    >
      <input type={type} name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      {icon && <Icon name={icon} size={18} />}
      <span>{label}</span>
    </label>
  );
}

/** Label + text input/select/textarea + error line. */
function Field({ id, label, required, error, children, className = "" }: { id: string; label: ReactNode; required?: boolean; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-label-md text-on-surface mb-1.5">
        {label}
        {required && (
          <>
            {" "}
            <span className="text-status-error" aria-hidden="true">*</span>
          </>
        )}
      </label>
      {children}
      {error && (
        <p id={`e-${id.replace(/^f-/, "")}`} className="mt-1 text-body-sm text-status-error">
          {error}
        </p>
      )}
    </div>
  );
}

const SectionTitle = ({ n, title }: { n: string; title: string }) => (
  <>
    <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-primary-container text-label-sm">{n}</span>
    {title}
  </>
);

const RequiresApproval = () => (
  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-status-warning text-label-sm">
    <Icon name="schedule" size={14} />
    Requires approval
  </span>
);

/** "5 min ago" style text for a waiting request. */
function agoText(ms: number, now: number): string {
  const minutes = Math.max(0, Math.round((now - ms) / 60000));
  return minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} days ago`;
}

/**
 * "Edit" tab of the Mentor profile (Mentor PRD M-26, screens 26a and 26b): four sections (Personal, Professional,
 * Expertise, Engagement), the amber "waiting for approval" banner, and a sticky save bar. Save and Discard turn on
 * only when something differs from what was loaded. Leaving the page with unsaved changes asks first.
 */
export function ProfileEditForm({
  profile,
  pending,
  email,
  phone,
  phoneVerified,
  now,
  onSaved,
  onPendingChange,
  formRef,
}: {
  profile: MentorProfile;
  pending: PendingChanges;
  email: string;
  phone: string;
  phoneVerified: boolean;
  now: number;
  onSaved: (profile: MentorProfile, pending: PendingChanges) => void;
  onPendingChange: (pending: PendingChanges) => void;
  formRef: React.RefObject<HTMLFormElement | null>;
}) {
  const { showToast } = useToast();
  const router = useRouter();
  // The form starts from the saved profile (with any waiting change shown in its box). No errors until Save.
  const [values, setValues] = useState<Values>(() => valuesFrom(profile, pending));
  // What was last saved, so the form knows when there are unsaved edits.
  const [baseline, setBaseline] = useState(() => JSON.stringify(draftFrom(valuesFrom(profile, pending))));
  const [errors, setErrors] = useState<Errors>({});
  const [skillText, setSkillText] = useState("");
  const [saving, setSaving] = useState(false);
  const skillInput = useRef<HTMLInputElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);

  const dirty = JSON.stringify(draftFrom(values)) !== baseline;
  const errorCount = Object.values(errors).filter(Boolean).length;
  const model = modelOf(values.model);
  const pendingKeys = (["organisation", "model"] as const).filter((key) => pending[key]);

  // Leaving the page with unsaved edits asks first (the browser's own prompt).
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  /** Changes one value and clears that field's error. */
  function set<K extends keyof Values>(key: K, value: Values[K], errorKey?: FieldKey) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errorKey && errors[errorKey]) setErrors((current) => ({ ...current, [errorKey]: undefined }));
  }

  const toggle = (key: "domains" | "stages" | "days", id: string, errorKey?: FieldKey) => set(key, values[key].includes(id) ? values[key].filter((x) => x !== id) : [...values[key], id], errorKey);

  function addSkill() {
    const skill = skillText.replace(/\s+/g, " ").trim().slice(0, 40);
    if (!skill) return;
    if (values.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) return setErrors((c) => ({ ...c, skills: "You already added this skill." }));
    if (values.skills.length >= SKILL_MAX) return setErrors((c) => ({ ...c, skills: `You can add up to ${SKILL_MAX} skills.` }));
    setValues((current) => ({ ...current, skills: [...current.skills, skill] }));
    setSkillText("");
    setErrors((c) => ({ ...c, skills: undefined }));
  }

  /** Puts the loaded values back and makes them the new starting point. */
  function reset(nextPending: PendingChanges = pending, nextProfile: MentorProfile = profile) {
    const start = valuesFrom(nextProfile, nextPending);
    setValues(start);
    setBaseline(JSON.stringify(draftFrom(start)));
    setErrors({});
  }

  async function save() {
    const draft = draftFrom(values);
    const found = validateProfile(draft, profile.otherDomains.length > 0);
    setErrors(found);
    const first = FIELD_ORDER.find((key) => found[key]);
    if (first) {
      requestAnimationFrame(() => {
        errorSummary.current?.scrollIntoView({ block: "nearest" });
        document.getElementById(FOCUS_ID[first])?.focus();
      });
      return;
    }
    setSaving(true);
    try {
      const result = await saveMentorProfile(draft, profile, pending);
      if (result.status === "capacity_below_current") {
        setErrors({ startups: "You mentor more startups than that right now." });
        requestAnimationFrame(() => document.getElementById(FOCUS_ID.startups)?.focus());
        return;
      }
      onSaved(result.profile, result.pending);
      setBaseline(JSON.stringify(draftFrom(values)));
      router.refresh(); // the name in the menu comes from the server
      const asked = result.asked.map((key) => PENDING_NAMES[key]);
      showToast(asked.length ? `Profile saved. Your ${asked.join(" and ")} change was sent to AmpliNxt for approval.` : "Profile saved. Startups now see the update.");
    } catch {
      showToast("We could not save your profile. Check your connection and try again.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function cancelRequest(key: "organisation" | "model") {
    let next: PendingChanges;
    try {
      next = await cancelPendingChange(key, pending);
    } catch {
      showToast("We could not cancel your request. Please try again.", "error");
      return;
    }
    onPendingChange(next);
    // The request is gone, so the form shows the live value again and that becomes the new starting point.
    const live = valuesFrom(profile, next);
    const updated: Values = key === "organisation" ? { ...values, organisation: live.organisation } : { ...values, model: live.model, note: live.note };
    setValues(updated);
    setBaseline(JSON.stringify(draftFrom(updated)));
    showToast(`Request cancelled. Your ${PENDING_NAMES[key]} stays as it is.`);
  }

  const err = (key: FieldKey) => errors[key];

  return (
    <section id="p-edit" role="tabpanel" aria-labelledby="t-edit">
      {/* Error summary (26b): focus lands here after a failed Save */}
      {errorCount > 0 && (
        <div ref={errorSummary} role="alert" tabIndex={-1} className="mb-4 px-4 py-3 rounded-xl bg-error-container text-[#93000a] flex items-center gap-2 outline-hidden">
          <Icon name="error" size={24} className="text-status-error" />
          <span className="text-label-md">{`Fix ${errorCount} field${errorCount === 1 ? "" : "s"} to save.`}</span>
        </div>
      )}

      {/* Pending approval banner (26a): one line per waiting change, each with Cancel request */}
      {pendingKeys.length > 0 && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-warning-container text-[#683d00]">
          <div className="flex items-start gap-2">
            <Icon name="pending_actions" size={24} className="text-status-warning shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-label-md">{`${pendingKeys.length} change${pendingKeys.length === 1 ? "" : "s"} waiting for AmpliNxt approval`}</p>
              <ul className="mt-1 flex flex-col gap-1.5">
                {pendingKeys.map((key) => {
                  const request = pending[key];
                  if (!request) return null;
                  const text = key === "organisation" ? `Organisation: ${pending.organisation?.from} → ${pending.organisation?.to}` : `Engagement model: ${modelOf(pending.model?.from ?? "").label} → ${modelOf(pending.model?.to ?? "").label}${pending.model?.toNote ? ` (${pending.model.toNote})` : ""}`;
                  return (
                    <li key={key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
                      <p className="text-body-md">
                        <span>{text}</span>
                        <span className="block text-body-sm opacity-80">{`Sent ${agoText(request.at, now)}`}</span>
                      </p>
                      <button
                        type="button"
                        aria-label={`Cancel request to change ${key === "organisation" ? "organisation" : "engagement model"}`}
                        onClick={() => cancelRequest(key)}
                        className="self-start sm:self-center shrink-0 text-label-md underline underline-offset-4 hover:no-underline"
                      >
                        Cancel request
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}

      <form ref={formRef} noValidate onSubmit={(event) => event.preventDefault()} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 flex flex-col gap-5">
          {/* 1. Personal (onboarding step 1). Phone and email are read-only. */}
          <fieldset className="bg-surface-card rounded-xl shadow-sm p-4 sm:p-6">
            <legend className="sr-only">Personal</legend>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4">
              <h2 className="text-headline-sm text-text-heading flex items-center gap-2">
                <SectionTitle n="01" title="Personal" />
              </h2>
              <span className="text-body-sm text-text-caption">Name, city and LinkedIn are shown to startups</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field id="f-name" label="Full name" required error={err("name")} className="md:col-span-2">
                <input id="f-name" type="text" className="mfield" maxLength={100} autoComplete="name" required aria-describedby="e-name" aria-invalid={err("name") ? true : undefined} value={values.fullName} onChange={(e) => set("fullName", e.target.value, "name")} />
              </Field>
              <Field id="f-city" label="City" required error={err("city")}>
                <input id="f-city" type="text" className="mfield" maxLength={80} autoComplete="address-level2" required aria-describedby="e-city" aria-invalid={err("city") ? true : undefined} value={values.city} onChange={(e) => set("city", e.target.value, "city")} />
              </Field>
              <Field id="f-state" label="State / UT" required error={err("state")}>
                <select id="f-state" className="mfield cursor-pointer" required aria-describedby="e-state" aria-invalid={err("state") ? true : undefined} value={values.state} onChange={(e) => set("state", e.target.value, "state")}>
                  <option value="">Select state</option>
                  {STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="f-email" label="Email">
                <input id="f-email" type="email" className="mfield" readOnly aria-describedby="h-contact" value={email} />
              </Field>
              <Field id="f-phone" label="Phone">
                <input id="f-phone" type="tel" className="mfield" readOnly aria-describedby="h-contact" value={phone} />
              </Field>
              <p id="h-contact" className="md:col-span-2 -mt-2 text-body-sm text-text-caption">
                {phoneVerified ? "Verified at signup and never" : "Never"} shown to startups. Contact AmpliNxt to change them.
              </p>
              <Field id="f-linkedin" label="LinkedIn profile" error={err("linkedin")} className="md:col-span-2">
                <input id="f-linkedin" type="url" className="mfield" maxLength={200} placeholder="https://www.linkedin.com/in/your-name" aria-describedby="e-linkedin" aria-invalid={err("linkedin") ? true : undefined} value={values.linkedin} onChange={(e) => set("linkedin", e.target.value, "linkedin")} />
              </Field>
            </div>
          </fieldset>

          {/* 2. Professional (step 2). The organisation needs AmpliNxt approval. */}
          <fieldset className="bg-surface-card rounded-xl shadow-sm p-4 sm:p-6">
            <legend className="sr-only">Professional</legend>
            <h2 className="mb-4 text-headline-sm text-text-heading flex items-center gap-2">
              <SectionTitle n="02" title="Professional" />
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="f-org" className="text-label-md text-on-surface">
                    Organisation <span className="text-status-error" aria-hidden="true">*</span>
                  </label>
                  <RequiresApproval />
                </div>
                <input id="f-org" type="text" className="mfield" maxLength={120} autoComplete="organization" required aria-describedby="e-org" aria-invalid={err("org") ? true : undefined} value={values.organisation} onChange={(e) => set("organisation", e.target.value, "org")} />
                {err("org") && (
                  <p id="e-org" className="mt-1 text-body-sm text-status-error">
                    {err("org")}
                  </p>
                )}
              </div>
              <Field id="f-designation" label="Current designation" required error={err("designation")}>
                <input id="f-designation" type="text" className="mfield" maxLength={100} autoComplete="organization-title" required aria-describedby="e-designation" aria-invalid={err("designation") ? true : undefined} value={values.designation} onChange={(e) => set("designation", e.target.value, "designation")} />
              </Field>
              <Field id="f-experience" label="Years of experience" required error={err("experience")}>
                <select id="f-experience" className="mfield cursor-pointer" required aria-describedby="e-experience" aria-invalid={err("experience") ? true : undefined} value={values.experience} onChange={(e) => set("experience", e.target.value, "experience")}>
                  <option value="">Select years</option>
                  {Object.entries(EXPERIENCE).map(([value, text]) => (
                    <option key={value} value={value}>
                      {text}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="f-bio" className="text-label-md text-on-surface">
                    Short bio <span className="text-status-error" aria-hidden="true">*</span>
                  </label>
                  <span className="text-body-sm text-text-caption" aria-live="polite">{`${values.bio.length} / ${BIO_MAX}`}</span>
                </div>
                <textarea id="f-bio" rows={5} className="mfield" maxLength={BIO_MAX} required aria-describedby="e-bio" aria-invalid={err("bio") ? true : undefined} value={values.bio} onChange={(e) => set("bio", e.target.value, "bio")} />
                {err("bio") && (
                  <p id="e-bio" className="mt-1 text-body-sm text-status-error">
                    {err("bio") ?? `Write at least ${BIO_MIN} characters.`}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* 3. Expertise (step 3): domains (at least 1), skills (3 to 15), preferred stages (optional) */}
          <fieldset className="bg-surface-card rounded-xl shadow-sm p-4 sm:p-6">
            <legend className="sr-only">Expertise</legend>
            <h2 className="mb-4 text-headline-sm text-text-heading flex items-center gap-2">
              <SectionTitle n="03" title="Expertise" />
            </h2>
            <div id="g-domains" tabIndex={-1} className="outline-hidden" aria-describedby="e-domains">
              <p className="text-label-md text-on-surface mb-2">
                Innovation domains <span className="text-status-error" aria-hidden="true">*</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(DOMAINS).map(([id, text]) => (
                  <Chip key={id} type="checkbox" name="domains" value={id} label={text} checked={values.domains.includes(id)} onChange={() => toggle("domains", id, "domains")} />
                ))}
              </div>
              {err("domains") && (
                <p id="e-domains" className="mt-1.5 text-body-sm text-status-error">
                  {err("domains")}
                </p>
              )}
            </div>
            <div className="mt-5">
              <label htmlFor="skill-input" className="block text-label-md text-on-surface mb-1.5">
                Skills / areas of help <span className="text-status-error" aria-hidden="true">*</span>
              </label>
              <ul className="flex flex-wrap gap-2 mb-2" aria-label="Your skills">
                {values.skills.map((skill) => (
                  <li key={skill} className="h-9 pl-3 pr-1 rounded-full bg-surface-container-high text-primary-container text-label-md inline-flex items-center gap-1">
                    <span>{skill}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${skill}`}
                      onClick={() => {
                        set("skills", values.skills.filter((s) => s !== skill), "skills");
                        skillInput.current?.focus();
                      }}
                      className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/60"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <input
                  ref={skillInput}
                  id="skill-input"
                  type="text"
                  className="mfield"
                  maxLength={40}
                  autoComplete="off"
                  enterKeyHint="done"
                  placeholder="Type a skill and press Add"
                  aria-describedby="e-skills h-skills"
                  aria-invalid={err("skills") ? true : undefined}
                  value={skillText}
                  onChange={(e) => setSkillText(e.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addSkill();
                    }
                  }}
                />
                <button type="button" onClick={addSkill} className="shrink-0 h-11 px-4 rounded-lg bg-surface-container-low text-primary-container text-label-md hover:bg-surface-container-high">
                  Add
                </button>
              </div>
              <p id="h-skills" className="mt-1 text-body-sm text-text-caption">{`${SKILL_MIN} to ${SKILL_MAX} skills, up to 40 characters each.`}</p>
              {err("skills") && (
                <p id="e-skills" className="mt-1 text-body-sm text-status-error">
                  {err("skills")}
                </p>
              )}
            </div>
            <div className="mt-5">
              <p className="text-label-md text-on-surface mb-2">
                Preferred startup stages <span className="text-text-caption font-normal">(optional)</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(STAGES).map(([id, text]) => (
                  <Chip key={id} type="checkbox" name="stages" value={id} label={text} checked={values.stages.includes(id)} onChange={() => toggle("stages", id)} />
                ))}
              </div>
            </div>
          </fieldset>
        </div>

        {/* 4. Engagement. The model and its note need AmpliNxt approval. */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          <fieldset className="bg-surface-card rounded-xl shadow-sm p-4 sm:p-6">
            <legend className="sr-only">Engagement</legend>
            <h2 className="mb-4 text-headline-sm text-text-heading flex items-center gap-2">
              <SectionTitle n="04" title="Engagement" />
            </h2>
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <p id="l-model" className="text-label-md text-on-surface">Engagement model</p>
                <RequiresApproval />
              </div>
              <div role="radiogroup" aria-labelledby="l-model" className="flex flex-wrap gap-2">
                {MODELS.map((m) => (
                  <Chip key={m.id} type="radio" name="model" value={m.id} label={m.label} icon={m.icon} checked={values.model === m.id} onChange={() => set("model", m.id, "note")} />
                ))}
              </div>
            </div>
            {model.note && (
              <div className="mt-4">
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="f-note" className="text-label-md text-on-surface">
                    Fee or equity note <span className="text-status-error" aria-hidden="true">*</span>
                  </label>
                  <span className="text-body-sm text-text-caption">{`${values.note.length} / ${NOTE_MAX}`}</span>
                </div>
                <textarea id="f-note" rows={3} className="mfield" maxLength={NOTE_MAX} aria-describedby="e-note" aria-invalid={err("note") ? true : undefined} value={values.note} onChange={(e) => set("note", e.target.value, "note")} />
                {err("note") && (
                  <p id="e-note" className="mt-1 text-body-sm text-status-error">
                    {err("note")}
                  </p>
                )}
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="f-hours" className="block text-label-md text-on-surface mb-1.5">
                  Hours / month <span className="text-status-error" aria-hidden="true">*</span>
                </label>
                <input id="f-hours" type="number" inputMode="numeric" min={1} max={40} step={1} className="mfield" aria-describedby="e-hours" aria-invalid={err("hours") ? true : undefined} value={values.hours} onChange={(e) => set("hours", e.target.value, "hours")} />
              </div>
              <div>
                <label htmlFor="f-startups" className="block text-label-md text-on-surface mb-1.5">
                  Max startups <span className="text-status-error" aria-hidden="true">*</span>
                </label>
                <input id="f-startups" type="number" inputMode="numeric" min={1} max={10} step={1} className="mfield" aria-describedby="e-startups" aria-invalid={err("startups") ? true : undefined} value={values.startups} onChange={(e) => set("startups", e.target.value, "startups")} />
              </div>
            </div>
            {err("hours") && (
              <p id="e-hours" className="mt-1 text-body-sm text-status-error">
                {err("hours")}
              </p>
            )}
            {err("startups") && (
              <p id="e-startups" className="mt-1 text-body-sm text-status-error">
                {err("startups")}
              </p>
            )}
            <div id="g-days" tabIndex={-1} className="mt-4 outline-hidden" aria-describedby="e-days">
              <p className="text-label-md text-on-surface mb-2">
                Available days <span className="text-status-error" aria-hidden="true">*</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d) => (
                  <Chip key={d.id} type="checkbox" name="days" value={d.id} label={d.label} narrow checked={values.days.includes(d.id)} onChange={() => toggle("days", d.id, "days")} />
                ))}
              </div>
              {err("days") && (
                <p id="e-days" className="mt-1.5 text-body-sm text-status-error">
                  {err("days")}
                </p>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="f-from" className="block text-label-md text-on-surface mb-1.5">From (IST)</label>
                <input id="f-from" type="time" className="mfield" aria-describedby="e-time" aria-invalid={err("time") ? true : undefined} value={values.from} onChange={(e) => set("from", e.target.value, "time")} />
              </div>
              <div>
                <label htmlFor="f-to" className="block text-label-md text-on-surface mb-1.5">To (IST)</label>
                <input id="f-to" type="time" className="mfield" aria-describedby="e-time" aria-invalid={err("time") ? true : undefined} value={values.to} onChange={(e) => set("to", e.target.value, "time")} />
              </div>
            </div>
            {err("time") && (
              <p id="e-time" className="mt-1 text-body-sm text-status-error">
                {err("time")}
              </p>
            )}
          </fieldset>

          <p className="px-4 py-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant flex items-start gap-2">
            <Icon name="info" size={18} className="text-secondary shrink-0" />
            <span>Most changes go live when you save. AmpliNxt reviews changes to your organisation and engagement model first; until then startups see the current values.</span>
          </p>
        </div>
      </form>

      {/* Save bar: sticky above the phone tabs. Save stays disabled until something changes. */}
      <div className="sticky bottom-20 md:bottom-4 z-30 mt-5 bg-surface-card/95 backdrop-blur rounded-xl shadow-md border border-border-subtle p-3 lg:p-4 flex items-center justify-between gap-3">
        <p className="hidden sm:flex items-center gap-1.5 text-body-sm text-text-caption">
          <Icon name={dirty ? "edit_note" : "check_circle"} size={18} className={dirty ? "text-status-warning" : "text-status-success"} />
          <span>{dirty ? "You have unsaved changes" : "All changes saved"}</span>
        </p>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={!dirty}
            onClick={() => {
              reset();
              showToast("Changes discarded.");
            }}
            className="flex-1 sm:flex-none h-11 sm:h-10 px-4 rounded-lg bg-surface-container-low text-on-surface-variant text-label-md hover:bg-surface-container-high disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Discard changes
          </button>
          <button
            type="button"
            disabled={!dirty || saving}
            onClick={save}
            className="flex-1 sm:flex-none h-11 sm:h-10 px-6 rounded-lg bg-primary-container text-on-primary text-label-md shadow-sm hover:bg-primary-hover disabled:bg-surface-container-high disabled:text-text-caption disabled:shadow-none disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
          >
            <Icon name="save" size={18} />
            Save
          </button>
        </div>
      </div>
    </section>
  );
}
