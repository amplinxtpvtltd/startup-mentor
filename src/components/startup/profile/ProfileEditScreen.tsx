"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatDayMonth, formatTime } from "@/lib/datetime";
import { startupRoutes } from "@/lib/portal/routes";
import { isOptionalHttpsUrl } from "@/lib/safeUrl";
import { CATEGORIES, FUNDING, STAGES, STATES, TEAM_SIZES, type CategoryKey, type FundingKey, type StageKey, type TeamSizeKey } from "@/lib/startup/options";
import { cancelPendingChange, saveProfileEdits, type DocId, type PendingChange, type ProfileData, type StartupProfile, type StoredDoc } from "@/lib/startup/profile";
// PROTOTYPE ONLY – remove before release: the demo reads/keeps the profile in this browser and shows one sample request.
import { demoDefaultPending } from "@/demo/startup/profileDemo";
import { useDemoProfile } from "@/demo/startup/useDemoProfile";
import { DocumentsEditor } from "./DocumentsEditor";
import { EditPendingBanner } from "./EditPendingBanner";
import styles from "./edit.module.css";

/** The text fields of the business profile (all required, at least 20 characters). */
const BUSINESS_FIELDS = [
  { key: "problem", label: "Problem" },
  { key: "solution", label: "Solution" },
  { key: "customer", label: "Target audience" },
  { key: "model", label: "Business model" },
  { key: "traction", label: "Traction" },
] as const;
type BusinessKey = (typeof BUSINESS_FIELDS)[number]["key"];

/** What the person edits. Key fields (name, category, stage) are here too; the server decides what needs approval. */
interface FormState {
  name: string;
  hqCity: string;
  hqState: string;
  website: string;
  linkedin: string;
  category: CategoryKey;
  stage: StageKey;
  funding: FundingKey;
  teamSize: TeamSizeKey;
  founders: Array<{ name: string; role: string }>;
  members: Array<{ name: string; role: string }>;
  texts: Record<BusinessKey, string>;
}

function toForm(profile: StartupProfile): FormState {
  return {
    name: profile.name,
    hqCity: profile.hqCity,
    hqState: profile.hqState,
    website: profile.website,
    linkedin: profile.linkedin,
    category: profile.category,
    stage: profile.stage,
    funding: profile.funding,
    teamSize: profile.teamSize,
    founders: profile.founders.map((f) => ({ name: f.name, role: f.role })),
    members: profile.members.map((m) => ({ name: m.name, role: m.role })),
    texts: { problem: profile.problem, solution: profile.solution, customer: profile.customer, model: profile.model, traction: profile.traction },
  };
}

/** Puts the form values back into a profile (what is sent to the server). */
function toProfile(base: StartupProfile, form: FormState): StartupProfile {
  return {
    ...base,
    name: form.name,
    hqCity: form.hqCity,
    hqState: form.hqState,
    website: form.website,
    linkedin: form.linkedin,
    category: form.category,
    stage: form.stage,
    funding: form.funding,
    teamSize: form.teamSize,
    founders: base.founders.map((f, i) => ({ ...f, name: form.founders[i]?.name ?? f.name, role: form.founders[i]?.role ?? f.role })),
    members: form.members,
    ...form.texts,
  };
}

type Errors = Partial<Record<"name" | "website" | "linkedin" | BusinessKey, string>>;

/** Row above a field: the label, plus the amber "Requires approval" tag on key fields. */
function LabelRow({ htmlFor, label, required = false, needsApproval = false }: { htmlFor: string; label: string; required?: boolean; needsApproval?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
      <label htmlFor={htmlFor} className="text-label-md text-text-heading">
        {label}
        {required && (
          <>
            {" "}
            <span className="text-status-error" aria-hidden="true">
              *
            </span>
          </>
        )}
      </label>
      {needsApproval && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-status-warning text-label-sm">
          <Icon name="lock" size={12} />
          Requires approval
        </span>
      )}
    </div>
  );
}

const SectionTitle = ({ id, icon, children }: { id: string; icon: string; children: ReactNode }) => (
  <h2 id={id} className="text-headline-sm text-text-heading flex items-center gap-2 mb-4">
    <Icon name={icon} className="text-primary-container" size={24} />
    {children}
  </h2>
);

/**
 * Profile edit (Startup PRD S-17).
 *
 * Wrapper that loads the saved profile and restarts the form whenever the saved data changes
 * (after a save, a cancelled request or a demo approval), so the form always starts from the truth.
 */
export function ProfileEditScreen({ data }: { data: ProfileData }) {
  // PROTOTYPE ONLY – remove before release: the demo keeps these in browser storage and shows one sample request.
  const { profile, pending, savedAt } = useDemoProfile(data, useMemo(() => demoDefaultPending(data.preparedAt), [data.preparedAt]));
  return <EditForm key={JSON.stringify([profile, pending, savedAt])} profile={profile} pending={pending} savedAt={savedAt} />;
}

function EditForm({ profile, pending, savedAt }: { profile: StartupProfile; pending: PendingChange[]; savedAt: number | undefined }) {
  const router = useRouter();
  const { showToast } = useToast();
  const baseline = useMemo(() => toForm(profile), [profile]);
  const [form, setForm] = useState<FormState>(baseline);
  const [picked, setPicked] = useState<Partial<Record<DocId, StoredDoc>>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const ids = useId();

  // Dirty = something differs from what is saved, or a file was picked. The Save button works only then.
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline) || Object.keys(picked).length > 0;

  // Ask the browser to warn before the page is closed with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const requested = (key: string) => pending.find((change) => change.key === key);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  function validate(): Errors {
    const found: Errors = {};
    if (form.name.trim().length < 2) found.name = "Enter 2–100 characters.";
    if (!isOptionalHttpsUrl(form.website)) found.website = "Use a full link starting with https://";
    if (!isOptionalHttpsUrl(form.linkedin)) found.linkedin = "Use a full link starting with https://";
    for (const field of BUSINESS_FIELDS) {
      if (form.texts[field.key].trim().length < 20) found[field.key] = "Write at least 20 characters.";
    }
    return found;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => {
        const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.focus();
        first?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }
    setSaving(true);
    try {
      const result = await saveProfileEdits({ profile: toProfile(profile, form), newDocs: picked });
      const parts: string[] = [];
      if (result.published) parts.push(`${result.published} ${result.published === 1 ? "change" : "changes"} published`);
      if (result.sent) parts.push(`${result.sent} sent for approval`);
      showToast(parts.length ? `Saved: ${parts.join(", ")}.` : "Nothing changed.", "success", "above-bar");
      if (result.sent) window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      showToast("We could not save your changes. Please try again.", "error", "above-bar");
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelRequest(key: string) {
    await cancelPendingChange(key);
    showToast("Change request cancelled", "success", "above-bar");
  }

  const field = (id: string) => `${ids}-${id}`;
  const lastSaved = savedAt ? `Last saved ${formatDayMonth(savedAt)}, ${formatTime(savedAt)}` : "No changes yet";

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8" style={{ paddingBottom: "7rem" }}>
      <div className="max-w-6xl mx-auto flex flex-col gap-5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-label-md">
          <Link href={startupRoutes.profile} className="text-text-caption hover:text-primary-container flex items-center gap-1">
            <Icon name="arrow_back" size={18} />
            Startup profile
          </Link>
          <span className="text-text-caption" aria-hidden="true">
            /
          </span>
          <span className="text-text-heading" aria-current="page">
            Edit
          </span>
        </nav>

        <section>
          <h1 className="text-headline-md sm:text-headline-lg text-text-heading">Edit startup profile</h1>
          <p className="text-body-md text-text-caption mt-1">Most changes publish straight away. Fields marked &quot;Requires approval&quot; are checked by AmpliNxt first.</p>
        </section>

        <EditPendingBanner pending={pending} onCancel={(key) => void handleCancelRequest(key)} onDecided={(message) => showToast(message, "success", "above-bar")} />

        <form id="profile-edit-form" onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 flex flex-col gap-5">
            {/* 1. Basic details */}
            <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6" aria-labelledby="basic-h">
              <SectionTitle id="basic-h" icon="domain">
                Basic details
              </SectionTitle>
              <div className="flex flex-col gap-4">
                <div>
                  <LabelRow htmlFor={field("name")} label="Startup name" required needsApproval />
                  <input id={field("name")} className={styles.field} type="text" maxLength={100} autoComplete="organization" value={form.name} aria-invalid={errors.name ? true : undefined} onChange={(e) => set("name", e.target.value)} />
                  {errors.name && <p className="text-body-sm text-status-error mt-1">{errors.name}</p>}
                  {requested("name") && <p className="text-body-sm text-status-warning mt-1">Requested: {requested("name")?.to} (waiting for approval)</p>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={field("city")} className="block text-label-md text-text-heading mb-1.5">HQ city</label>
                    <input id={field("city")} className={styles.field} type="text" maxLength={80} autoComplete="address-level2" value={form.hqCity} onChange={(e) => set("hqCity", e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor={field("state")} className="block text-label-md text-text-heading mb-1.5">State</label>
                    <select id={field("state")} className={styles.field} value={form.hqState} onChange={(e) => set("hqState", e.target.value)}>
                      <option value="">Select state</option>
                      {STATES.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={field("web")} className="block text-label-md text-text-heading mb-1.5">Website</label>
                    <input id={field("web")} className={styles.field} type="url" maxLength={200} placeholder="https://" value={form.website} aria-invalid={errors.website ? true : undefined} onChange={(e) => set("website", e.target.value)} />
                    {errors.website && <p className="text-body-sm text-status-error mt-1">{errors.website}</p>}
                  </div>
                  <div>
                    <label htmlFor={field("li")} className="block text-label-md text-text-heading mb-1.5">LinkedIn</label>
                    <input id={field("li")} className={styles.field} type="url" maxLength={200} placeholder="https://linkedin.com/company/…" value={form.linkedin} aria-invalid={errors.linkedin ? true : undefined} onChange={(e) => set("linkedin", e.target.value)} />
                    {errors.linkedin && <p className="text-body-sm text-status-error mt-1">{errors.linkedin}</p>}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <LabelRow htmlFor={field("cat")} label="Category" needsApproval />
                    <select id={field("cat")} className={styles.field} value={form.category} onChange={(e) => set("category", e.target.value as CategoryKey)}>
                      {Object.entries(CATEGORIES).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    {requested("category") && <p className="text-body-sm text-status-warning mt-1">Requested: {requested("category")?.to} (waiting for approval)</p>}
                  </div>
                  <div>
                    <LabelRow htmlFor={field("stage")} label="Current stage" needsApproval />
                    <select id={field("stage")} className={styles.field} value={form.stage} onChange={(e) => set("stage", e.target.value as StageKey)}>
                      {Object.entries(STAGES).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    {requested("stage") && <p className="text-body-sm text-status-warning mt-1">Requested: {requested("stage")?.to} (waiting for approval)</p>}
                  </div>
                </div>
                <div className="sm:w-1/2 sm:pr-2">
                  <label htmlFor={field("fund")} className="block text-label-md text-text-heading mb-1.5">Funding stage</label>
                  <select id={field("fund")} className={styles.field} value={form.funding} onChange={(e) => set("funding", e.target.value as FundingKey)}>
                    {Object.entries(FUNDING).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* 2. Business profile (minor edits) */}
            <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6" aria-labelledby="biz-h">
              <SectionTitle id="biz-h" icon="insights">
                Business profile
              </SectionTitle>
              <div className="flex flex-col gap-4">
                {BUSINESS_FIELDS.map((item) => (
                  <div key={item.key}>
                    <label htmlFor={field(item.key)} className="block text-label-md text-text-heading mb-1.5">
                      {item.label} <span className="text-status-error">*</span>
                    </label>
                    <textarea
                      id={field(item.key)}
                      className={`${styles.field} resize-y`}
                      rows={3}
                      maxLength={1000}
                      value={form.texts[item.key]}
                      aria-invalid={errors[item.key] ? true : undefined}
                      onChange={(e) => setForm((current) => ({ ...current, texts: { ...current.texts, [item.key]: e.target.value } }))}
                    />
                    {errors[item.key] && <p className="text-body-sm text-status-error mt-1">{errors[item.key]}</p>}
                  </div>
                ))}
              </div>
            </section>

            {/* 3. Team (minor edits) */}
            <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6" aria-labelledby="team-h">
              <SectionTitle id="team-h" icon="group">
                Team
              </SectionTitle>
              <p className="text-label-sm uppercase tracking-wider text-text-caption mb-2">Founders</p>
              <div className="flex flex-col gap-2">
                {form.founders.map((founder, index) => (
                  <div key={index} className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-lg bg-surface-container-low">
                    <input className={styles.field} type="text" maxLength={80} aria-label={`Founder ${index + 1} name`} value={founder.name} onChange={(e) => set("founders", form.founders.map((f, i) => (i === index ? { ...f, name: e.target.value } : f)))} />
                    <input className={styles.field} type="text" maxLength={80} aria-label={`Founder ${index + 1} role`} value={founder.role} onChange={(e) => set("founders", form.founders.map((f, i) => (i === index ? { ...f, role: e.target.value } : f)))} />
                  </div>
                ))}
              </div>
              <div className="mt-4 sm:w-1/2 sm:pr-2">
                <label htmlFor={field("size")} className="block text-label-md text-text-heading mb-1.5">Team size</label>
                <select id={field("size")} className={styles.field} value={form.teamSize} onChange={(e) => set("teamSize", e.target.value as TeamSizeKey)}>
                  {Object.entries(TEAM_SIZES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between mt-5 mb-2">
                <p className="text-label-sm uppercase tracking-wider text-text-caption">Key team members</p>
                <button
                  type="button"
                  onClick={() => {
                    if (form.members.length >= 10) return showToast("You can list up to 10 key members", "success", "above-bar");
                    set("members", [...form.members, { name: "", role: "" }]);
                  }}
                  className="text-label-md text-primary-container hover:underline flex items-center gap-1"
                >
                  <Icon name="person_add" size={18} />
                  Add member
                </button>
              </div>
              <div className="flex flex-col gap-2">
                {form.members.map((member, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input className={`${styles.field} flex-1`} type="text" maxLength={80} placeholder="Name" aria-label="Member name" value={member.name} onChange={(e) => set("members", form.members.map((m, i) => (i === index ? { ...m, name: e.target.value } : m)))} />
                    <input className={`${styles.field} flex-1`} type="text" maxLength={80} placeholder="Role" aria-label="Member role" value={member.role} onChange={(e) => set("members", form.members.map((m, i) => (i === index ? { ...m, role: e.target.value } : m)))} />
                    <button type="button" aria-label="Remove member" onClick={() => set("members", form.members.filter((_, i) => i !== index))} className="w-10 h-10 rounded-lg hover:bg-error-container/50 text-text-caption hover:text-status-error flex items-center justify-center shrink-0">
                      <Icon name="delete_outline" size={20} />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* 4. Documents */}
            <DocumentsEditor documents={profile.documents} picked={picked} pending={pending} onPick={(id, file) => setPicked((current) => ({ ...current, [id]: file }))} />
          </div>

          {/* Right: how edits work + link to the profile */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 flex flex-col gap-4">
            <section className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5" aria-labelledby="how-h">
              <h2 id="how-h" className="text-title text-text-heading flex items-center gap-2">
                <Icon name="info" className="text-primary-container" size={24} />
                How edits work
              </h2>
              <div className="mt-3 flex flex-col gap-3 text-body-sm text-on-surface-variant">
                <div className="flex items-start gap-2">
                  <Icon name="bolt" size={18} className="text-status-success shrink-0" />
                  <p>
                    <strong className="text-text-heading">Publish straight away:</strong> location, website, LinkedIn, funding stage, business profile, traction, team and pitch deck.
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <Icon name="lock" size={18} className="text-status-warning shrink-0" />
                  <p>
                    <strong className="text-text-heading">Requires approval:</strong> startup name, category, stage and company documents.
                  </p>
                </div>
              </div>
            </section>
            <Link href={startupRoutes.profile} className="h-11 rounded-lg bg-surface-card border border-border-subtle text-label-md text-primary-container hover:bg-surface-container-low flex items-center justify-center gap-2">
              <Icon name="visibility" size={18} />
              View profile
            </Link>
          </aside>
        </form>
      </div>

      {/* Sticky action bar */}
      <div data-print="hide" className="fixed bottom-0 right-0 left-0 lg:left-64 z-40 bg-surface-card/95 backdrop-blur border-t border-border-subtle" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center gap-3">
          <p className="hidden sm:flex items-center gap-1.5 text-body-sm text-text-caption mr-auto" aria-live="polite">
            {dirty ? (
              "You have unsaved changes."
            ) : (
              <>
                <Icon name="history" size={18} />
                {lastSaved}
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => (dirty ? setLeaveOpen(true) : router.push(startupRoutes.profile))}
            className="ml-auto sm:ml-0 h-11 px-5 rounded-lg text-label-md text-primary-container hover:bg-surface-container-low"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="profile-edit-form"
            disabled={!dirty || saving}
            className="h-11 px-6 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon name={saving ? "progress_activity" : "save"} size={18} className={saving ? "animate-spin" : ""} />
            Save changes
          </button>
        </div>
      </div>

      {/* Leave without saving? */}
      <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} title="Discard your unsaved changes?" icon="warning" size="sm">
        <p className="text-body-md text-text-caption">Your edits will be lost.</p>
        <div className="mt-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="secondary" onClick={() => setLeaveOpen(false)}>
            Keep editing
          </Button>
          <Button variant="danger" onClick={() => router.push(startupRoutes.profile)}>
            Discard changes
          </Button>
        </div>
      </Modal>
    </div>
  );
}
